"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date, datetime, timezone
from decimal import Decimal
import json
import logging
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import asc, desc, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.booking import BookingPayment, FlightBooking
from app.models.travel import (
    AppSetting,
    Budget,
    Event,
    EventPassenger,
    EventProposal,
    Expense,
    Passenger,
)
from app.schemas.booking import BookingCreate
from app.schemas.travel import EventProposalCreate, EventProposalUpdate
from app.services.booking_service import (
    _build_qr_payload,
    _compute_verified_pricing,
    _format_booking_ref,
    _round_inr,
    _safe_json_loads,
    _serialize_booking,
    ensure_booking_tables_exist,
)
from app.services.catboost_service import verify_prediction_integrity
from app.services.settings_notifications_service import (
    get_active_settings,
    insert_notification_safe,
)

logger = logging.getLogger(__name__)

_PROPOSAL_TABLE_VERIFIED: set[int] = set()


def ensure_proposal_tables_exist(db: Session) -> None:
    """Safely ensure event_proposals table exists without destructive DDL."""
    bind = db.get_bind()
    bind_key = id(bind)
    if bind_key in _PROPOSAL_TABLE_VERIFIED:
        return
    try:
        EventProposal.__table__.create(bind=bind, checkfirst=True)
        _PROPOSAL_TABLE_VERIFIED.add(bind_key)
    except SQLAlchemyError as exc:
        logger.warning("Unable to verify event_proposals table: %s", exc)


def _iso_date(val: date | datetime | str | None) -> str | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.date().isoformat()
    if isinstance(val, date):
        return val.isoformat()
    return str(val)[:10]


def _iso_dt(val: datetime | str | None) -> str | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d %H:%M:%S")
    return str(val)


def _normalize_payment_status_value(raw_status: str | None) -> str | None:
    if not raw_status:
        return None
    s = str(raw_status).strip()
    if s in ("Paid", "Verified Paid"):
        return "Paid"
    if "Fail" in s:
        return "Failed"
    if s in ("Not Paid", "Unpaid", "Pending Payment", "Pending Verification", "Provider Unconfigured"):
        return "Not Paid"
    return s


def _load_planner_metadata_map(db: Session, event_ids: list[int]) -> dict[int, dict[str, Any]]:
    if not event_ids:
        return {}
    key_to_eid = {f"event_plan_meta_{int(eid)}": int(eid) for eid in event_ids}
    rows = db.scalars(
        select(AppSetting).where(AppSetting.setting_key.in_(list(key_to_eid.keys())))
    ).all()
    out: dict[int, dict[str, Any]] = {}
    for row in rows:
        eid = key_to_eid.get(row.setting_key)
        if eid is None or not row.settings_json:
            continue
        parsed = _safe_json_loads(row.settings_json, None)
        if isinstance(parsed, dict):
            out[eid] = parsed
    return out


def _save_planner_metadata_in_tx(db: Session, event_id: int, metadata: dict[str, Any]) -> None:
    key = f"event_plan_meta_{int(event_id)}"
    serialized = json.dumps(metadata, default=str)
    existing = db.get(AppSetting, key)
    if existing is None:
        db.add(AppSetting(setting_key=key, settings_json=serialized))
    else:
        existing.settings_json = serialized


def _serialize_proposal(row: EventProposal, effective_payment_status: str | None = None) -> dict[str, Any]:
    snap = _safe_json_loads(row.snapshot_json, {})
    if not isinstance(snap, dict):
        snap = {}
    computed_status = row.proposal_status
    if effective_payment_status == "Paid":
        computed_status = "Confirmed / Paid"
    return {
        "id": int(row.id),
        "proposal_ref": row.proposal_ref,
        "event_id": int(row.event_id),
        "booking_id": int(row.booking_id) if row.booking_id is not None else None,
        "version": int(row.version),
        "template_key": row.template_key,
        "customer_name": row.customer_name,
        "customer_email": row.customer_email,
        "customer_phone": row.customer_phone,
        "personal_message": row.personal_message,
        "valid_until": _iso_date(row.valid_until),
        "terms_and_conditions": row.terms_and_conditions,
        "proposal_status": computed_status,
        "quoted_total_inr": float(row.quoted_total_inr or 0),
        "snapshot": snap,
        "created_at": _iso_dt(row.created_at),
        "updated_at": _iso_dt(row.updated_at),
    }


def resolve_event_payment_and_booking_map(
    db: Session,
    event_ids: list[int],
    *,
    planner_meta_by_event: dict[int, dict[str, Any]] | None = None,
    include_proposals: bool = False,
) -> dict[int, dict[str, Any]]:
    """Bulk resolve linked bookings, payment status, and proposals for a set of events."""
    if not event_ids:
        return {}

    ensure_booking_tables_exist(db)
    ensure_proposal_tables_exist(db)

    meta_map = (
        planner_meta_by_event
        if planner_meta_by_event is not None
        else _load_planner_metadata_map(db, event_ids)
    )

    booking_rows = db.scalars(
        select(FlightBooking)
        .where(FlightBooking.event_id.in_(event_ids))
        .order_by(FlightBooking.id.desc())
    ).all()

    bookings_by_event: dict[int, list[FlightBooking]] = {}
    for bk in booking_rows:
        if bk.event_id is not None:
            bookings_by_event.setdefault(int(bk.event_id), []).append(bk)

    proposal_rows = db.scalars(
        select(EventProposal)
        .where(EventProposal.event_id.in_(event_ids))
        .order_by(EventProposal.version.desc(), EventProposal.id.desc())
    ).all()

    proposals_by_event: dict[int, list[EventProposal]] = {}
    for prp in proposal_rows:
        proposals_by_event.setdefault(int(prp.event_id), []).append(prp)

    # Fetch BookingPayment audit rows in one bulk query if any linked bookings exist
    selected_booking_by_event: dict[int, FlightBooking] = {}
    selected_booking_ids: list[int] = []
    for eid in event_ids:
        candidates = bookings_by_event.get(eid, [])
        if not candidates:
            continue
        non_cancelled = [b for b in candidates if b.booking_status != "Cancelled"]
        chosen = non_cancelled[0] if non_cancelled else candidates[0]
        selected_booking_by_event[eid] = chosen
        selected_booking_ids.append(int(chosen.id))

    payments_by_booking: dict[int, list[BookingPayment]] = {}
    if selected_booking_ids:
        pay_rows = db.scalars(
            select(BookingPayment)
            .where(BookingPayment.booking_id.in_(selected_booking_ids))
            .order_by(BookingPayment.id.desc())
        ).all()
        for pay in pay_rows:
            payments_by_booking.setdefault(int(pay.booking_id), []).append(pay)

    out: dict[int, dict[str, Any]] = {}
    for eid in event_ids:
        bk = selected_booking_by_event.get(eid)
        meta = meta_map.get(eid) or {}
        meta_pay = meta.get("payment_info") if isinstance(meta.get("payment_info"), dict) else {}
        prps = proposals_by_event.get(eid, [])

        serialized_bk: dict[str, Any] | None = None
        if bk is not None:
            serialized_bk = _serialize_booking(bk, payments_by_booking.get(int(bk.id), []))
            pay_status = _normalize_payment_status_value(bk.payment_status) or "Not Paid"
            pay_method = serialized_bk.get("payment_method")
        elif meta_pay.get("payment_status"):
            pay_status = _normalize_payment_status_value(meta_pay.get("payment_status")) or "Not Paid"
            pay_method = meta_pay.get("payment_method")
        elif prps or meta:
            pay_status = "Not Paid"
            pay_method = meta_pay.get("payment_method")
        else:
            pay_status = "Not Set"
            pay_method = None

        receipt_eligible = pay_status == "Paid"

        serialized_prps = [_serialize_proposal(p, pay_status) for p in prps]
        latest_prp = serialized_prps[0] if serialized_prps else None
        if pay_status == "Paid" and latest_prp is not None:
            prop_status = "Confirmed / Paid"
        elif latest_prp is not None:
            prop_status = latest_prp["proposal_status"]
        else:
            prop_status = None

        entry: dict[str, Any] = {
            "payment_status": pay_status,
            "payment_method": pay_method,
            "receipt_eligible": receipt_eligible,
            "linked_booking": serialized_bk,
            "proposals_count": len(serialized_prps),
            "proposal_status": prop_status,
            "latest_proposal": (
                {
                    "id": latest_prp["id"],
                    "proposal_ref": latest_prp["proposal_ref"],
                    "version": latest_prp["version"],
                    "template_key": latest_prp["template_key"],
                    "customer_name": latest_prp["customer_name"],
                    "customer_email": latest_prp["customer_email"],
                    "proposal_status": latest_prp["proposal_status"],
                    "valid_until": latest_prp["valid_until"],
                    "quoted_total_inr": latest_prp["quoted_total_inr"],
                    "created_at": latest_prp["created_at"],
                }
                if latest_prp
                else None
            ),
        }
        if include_proposals:
            entry["proposals"] = serialized_prps
        out[eid] = entry

    return out


def _get_effective_event_payment_status(
    db: Session, event_id: int
) -> tuple[str, FlightBooking | None, dict[str, Any] | None]:
    ensure_booking_tables_exist(db)
    meta_map = _load_planner_metadata_map(db, [event_id])
    meta = meta_map.get(event_id)
    bk_rows = db.scalars(
        select(FlightBooking)
        .where(FlightBooking.event_id == event_id)
        .order_by(FlightBooking.id.desc())
    ).all()
    non_cancelled = [b for b in bk_rows if b.booking_status != "Cancelled"]
    bk = non_cancelled[0] if non_cancelled else (bk_rows[0] if bk_rows else None)

    if bk is not None:
        status = _normalize_payment_status_value(bk.payment_status) or "Not Paid"
        return status, bk, meta
    meta_pay = meta.get("payment_info") if isinstance(meta, dict) and isinstance(meta.get("payment_info"), dict) else {}
    if meta_pay.get("payment_status"):
        return _normalize_payment_status_value(meta_pay.get("payment_status")) or "Not Paid", None, meta
    return "Not Paid", None, meta


def list_event_proposals(db: Session, event_id: int) -> list[dict[str, Any]]:
    ensure_proposal_tables_exist(db)
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    pay_status, _, _ = _get_effective_event_payment_status(db, event_id)
    rows = db.scalars(
        select(EventProposal)
        .where(EventProposal.event_id == event_id)
        .order_by(EventProposal.version.desc(), EventProposal.id.desc())
    ).all()
    return [_serialize_proposal(r, pay_status) for r in rows]


def _format_proposal_ref(event_code: str, version: int, now_dt: datetime) -> str:
    return f"SKY-PRP-{now_dt.strftime('%Y%m%d')}-{event_code}-V{version}"


def _build_proposal_snapshot(
    *,
    proposal_ref: str,
    version: int,
    event: Event,
    passengers: list[Passenger],
    booking: FlightBooking | None,
    planner_meta: dict[str, Any] | None,
    budgets_sum: float,
    payload: EventProposalCreate,
    now_dt: datetime,
) -> tuple[dict[str, Any], Decimal]:
    meta = planner_meta or {}
    fare_meta = meta.get("fare_summary") if isinstance(meta.get("fare_summary"), dict) else {}
    budget_meta = meta.get("budget_overview") if isinstance(meta.get("budget_overview"), dict) else {}
    flight_meta = meta.get("flight_schedule") if isinstance(meta.get("flight_schedule"), dict) else {}
    pred_meta = meta.get("prediction_context") if isinstance(meta.get("prediction_context"), dict) else {}

    # Combine passenger roster from EventPassengers or Booking passenger_details
    roster: list[dict[str, Any]] = []
    if passengers:
        for p in passengers:
            roster.append(
                {
                    "passenger_code": p.passenger_code or f"P{int(p.id):04d}",
                    "full_name": p.full_name,
                    "preferred_airline": p.preferred_airline or "No Preference",
                    "preferred_class": p.preferred_class or "Any Class",
                    "seat_preference": None,
                }
            )
    elif booking and booking.passenger_details_json:
        bk_pax = _safe_json_loads(booking.passenger_details_json, [])
        if isinstance(bk_pax, list):
            for idx, item in enumerate(bk_pax, start=1):
                if isinstance(item, dict) and item.get("full_name"):
                    roster.append(
                        {
                            "passenger_code": f"PAX-{idx:02d}",
                            "full_name": item.get("full_name"),
                            "preferred_airline": booking.airline or "Assigned Flight",
                            "preferred_class": booking.travel_class or "Economy",
                            "seat_preference": item.get("seat_preference"),
                        }
                    )
    elif isinstance(meta.get("passenger_details"), list):
        for idx, item in enumerate(meta.get("passenger_details", []), start=1):
            if isinstance(item, dict) and item.get("full_name"):
                roster.append(
                    {
                        "passenger_code": f"PAX-{idx:02d}",
                        "full_name": item.get("full_name"),
                        "preferred_airline": flight_meta.get("airline") or "Assigned Flight",
                        "preferred_class": flight_meta.get("travel_class") or "Economy",
                        "seat_preference": item.get("seat_preference"),
                    }
                )

    pax_count = max(int(event.passenger_count or 1), len(roster), 1)
    seats_list: list[str] = []
    if booking and booking.seat_preferences_json:
        parsed_seats = _safe_json_loads(booking.seat_preferences_json, [])
        if isinstance(parsed_seats, list):
            seats_list = [str(s) for s in parsed_seats if s]
    elif isinstance(flight_meta.get("seat_preferences"), list):
        seats_list = [str(s) for s in flight_meta.get("seat_preferences", []) if s]

    # Attach seats onto roster sequentially if individual roster items don't already have seats
    for idx, r in enumerate(roster):
        if not r.get("seat_preference") and idx < len(seats_list):
            r["seat_preference"] = seats_list[idx]

    # Resolve flight schedule fields from booking -> prediction_context -> flight_meta
    airline = (booking.airline if booking else None) or pred_meta.get("airline") or flight_meta.get("airline") or "Airline TBD"
    flight_number = (booking.flight_number if booking else None) or pred_meta.get("flight") or flight_meta.get("flight_number") or "TBD"
    travel_class = (booking.travel_class if booking else None) or pred_meta.get("class") or flight_meta.get("travel_class") or "Economy"
    departure_time = (booking.departure_time if booking else None) or pred_meta.get("departure_time") or flight_meta.get("departure_time") or ""
    arrival_time = (booking.arrival_time if booking else None) or pred_meta.get("arrival_time") or flight_meta.get("arrival_time") or ""
    stops = (booking.stops if booking else None) or pred_meta.get("stops") or flight_meta.get("stops") or ""
    duration_hours = (
        float(booking.duration_hours)
        if booking and booking.duration_hours is not None
        else (
            float(pred_meta["duration"])
            if pred_meta.get("duration") is not None
            else flight_meta.get("duration_hours")
        )
    )

    # Resolve pricing accurately from persisted booking or planner metadata
    if booking is not None:
        unit_fare = float(booking.unit_fare_inr or 0)
        base_fare_total = float(booking.base_fare_total_inr or 0)
        discount_total = float(booking.discount_amount_inr or 0)
        additional_charges = float(booking.additional_charges_inr or 0)
        additional_note = booking.additional_charges_note
        final_airfare_total = max(0.0, round(base_fare_total - discount_total, 2))
        final_quoted_total = float(booking.final_amount_inr or 0)
        fare_source_type = booking.fare_source_type or "CATBOOST_PREDICTED"
        discount_type = booking.discount_type or "NONE"
        discount_scope = booking.discount_scope or "PER_PASSENGER"
        discount_input = float(booking.discount_input_value or 0)
    else:
        unit_fare = float(fare_meta.get("activeFarePerPassenger") or pred_meta.get("predicted_price") or 0)
        base_fare_total = float(fare_meta.get("estimatedTotalGroupFare") or round(unit_fare * pax_count, 2))
        discount_total = float(fare_meta.get("appliedDiscountTotal") or 0)
        additional_charges = float(fare_meta.get("additionalChargesAmount") or 0)
        additional_note = fare_meta.get("additionalChargesLabel")
        final_airfare_total = float(
            fare_meta.get("finalEstimatedTotal")
            if fare_meta.get("finalEstimatedTotal") is not None
            else max(0.0, round(base_fare_total - discount_total, 2))
        )
        planned_exp = float(budget_meta.get("totalPlannedExpenditure") or 0)
        final_quoted_total = max(planned_exp, round(final_airfare_total + additional_charges, 2), float(budgets_sum or 0))
        fare_source_type = str(fare_meta.get("fareSourceType") or ("CATBOOST_PREDICTED" if pred_meta else "PLANNING"))
        discount_type = str(fare_meta.get("discountType") or "NONE")
        discount_scope = str(fare_meta.get("discountScope") or "PER_PASSENGER")
        discount_input = float(fare_meta.get("discountInputValue") or 0)

    allocs = budget_meta.get("allocations") if isinstance(budget_meta.get("allocations"), dict) else {}
    airfare_alloc = float(allocs.get("airfare") if allocs.get("airfare") is not None else final_airfare_total)
    accommodation_alloc = float(allocs.get("accommodation") or 0)
    food_alloc = float(allocs.get("food") or 0)
    transport_alloc = float(allocs.get("local_transport") or 0)
    visa_alloc = float(allocs.get("visa_documentation") or 0)
    insurance_alloc = float(allocs.get("travel_insurance") or 0)
    other_alloc = float(allocs.get("other_expenses") or 0)
    other_alloc_total = round(
        accommodation_alloc + food_alloc + transport_alloc + visa_alloc + insurance_alloc + other_alloc,
        2,
    )
    total_allocated_budget = float(budget_meta.get("totalEventBudget") or budgets_sum or 0)
    total_planned_exp = float(
        budget_meta.get("totalPlannedExpenditure")
        or (round(airfare_alloc + other_alloc_total + additional_charges, 2) if other_alloc_total > 0 else final_quoted_total)
    )
    if final_quoted_total <= 0 and total_planned_exp > 0:
        final_quoted_total = total_planned_exp

    avg_per_pax = round(final_quoted_total / pax_count, 2) if pax_count > 0 else 0.0

    snapshot = {
        "header": {
            "proposal_ref": proposal_ref,
            "version": version,
            "template_key": payload.template_key,
            "generated_at": now_dt.isoformat(),
            "valid_until": _iso_date(payload.valid_until),
            "proposal_status": payload.proposal_status,
            "payment_status": "Not Paid",
            "currency": "INR",
        },
        "customer": {
            "customer_name": payload.customer_name,
            "customer_email": payload.customer_email,
            "customer_phone": payload.customer_phone,
        },
        "event": {
            "id": int(event.id),
            "event_code": event.event_code,
            "event_name": event.event_name,
            "event_type": event.event_type,
            "travel_type": event.travel_type,
            "organizer_name": event.organizer_name,
            "source_city": event.source_city,
            "destination_city": event.destination_city,
            "departure_date": _iso_date(event.departure_date),
            "return_date": _iso_date(event.return_date),
            "passenger_count": pax_count,
            "status": event.status,
            "booking_ref": booking.booking_ref if booking else None,
        },
        "flight": {
            "airline": airline,
            "flight_number": flight_number,
            "travel_class": travel_class,
            "departure_time": departure_time,
            "arrival_time": arrival_time,
            "stops": stops,
            "duration_hours": duration_hours,
            "seat_preferences": seats_list,
        },
        "fare_breakdown": {
            "fare_source_type": fare_source_type,
            "prediction_id": pred_meta.get("prediction_id"),
            "base_fare_per_passenger": unit_fare,
            "passenger_count": pax_count,
            "estimated_group_fare": base_fare_total,
            "discount_type": discount_type,
            "discount_scope": discount_scope,
            "discount_input_value": discount_input,
            "discount_amount_inr": discount_total,
            "final_airfare_total": final_airfare_total,
            "additional_charges_inr": additional_charges,
            "additional_charges_note": additional_note,
            "quoted_total_inr": final_quoted_total,
            "average_per_passenger_inr": avg_per_pax,
        },
        "budget_breakdown": {
            "total_allocated_budget": total_allocated_budget,
            "airfare_allocation": airfare_alloc,
            "accommodation_allocation": accommodation_alloc,
            "food_allocation": food_alloc,
            "local_transport_allocation": transport_alloc,
            "visa_documentation_allocation": visa_alloc,
            "travel_insurance_allocation": insurance_alloc,
            "other_expenses_allocation": other_alloc,
            "other_planned_total": other_alloc_total,
            "total_planned_expenditure": total_planned_exp,
        },
        "passengers": roster,
        "personal_message": payload.personal_message or "",
        "terms_and_conditions": payload.terms_and_conditions or "",
    }
    return snapshot, _round_inr(Decimal(str(final_quoted_total)))


def create_event_proposal(
    db: Session, event_id: int, payload: EventProposalCreate
) -> dict[str, Any]:
    ensure_proposal_tables_exist(db)
    ensure_booking_tables_exist(db)

    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    pay_status, booking, planner_meta = _get_effective_event_payment_status(db, event_id)
    if pay_status == "Paid":
        raise HTTPException(
            status_code=409,
            detail="This event is already marked Paid. Paid events use Payment Receipts instead of generating new Customer Proposals.",
        )
    if pay_status == "Failed":
        raise HTTPException(
            status_code=409,
            detail="Cannot generate a Customer Proposal for an event with Payment Failed status.",
        )

    passengers = db.scalars(
        select(Passenger)
        .join(EventPassenger, EventPassenger.passenger_id == Passenger.id)
        .where(EventPassenger.event_id == event_id)
        .order_by(EventPassenger.id.asc())
    ).all()

    budgets_sum = float(
        db.scalar(
            select(Budget.allocated_amount)
            .where(Budget.event_id == event_id)
        )
        or 0
    )
    # Sum all event budgets cleanly if multiple exist
    all_event_budgets = db.scalars(select(Budget.allocated_amount).where(Budget.event_id == event_id)).all()
    if all_event_budgets:
        budgets_sum = float(sum(Decimal(str(v)) for v in all_event_budgets))

    existing = db.scalars(
        select(EventProposal)
        .where(EventProposal.event_id == event_id)
        .order_by(EventProposal.version.desc(), EventProposal.id.desc())
    ).all()
    next_version = (int(existing[0].version) + 1) if existing else 1
    now_dt = datetime.now(timezone.utc)
    proposal_ref = _format_proposal_ref(event.event_code, next_version, now_dt)

    # Guarantee uniqueness even under concurrent version attempts
    collision = db.scalar(select(EventProposal).where(EventProposal.proposal_ref == proposal_ref))
    if collision is not None:
        proposal_ref = f"{proposal_ref}-{uuid4().hex[:4].upper()}"

    snapshot, quoted_total = _build_proposal_snapshot(
        proposal_ref=proposal_ref,
        version=next_version,
        event=event,
        passengers=passengers,
        booking=booking,
        planner_meta=planner_meta,
        budgets_sum=budgets_sum,
        payload=payload,
        now_dt=now_dt,
    )

    try:
        row = EventProposal(
            proposal_ref=proposal_ref,
            event_id=int(event.id),
            booking_id=int(booking.id) if booking is not None else None,
            version=next_version,
            template_key=payload.template_key,
            customer_name=payload.customer_name,
            customer_email=payload.customer_email,
            customer_phone=payload.customer_phone,
            personal_message=payload.personal_message,
            valid_until=payload.valid_until,
            terms_and_conditions=payload.terms_and_conditions,
            proposal_status=payload.proposal_status,
            quoted_total_inr=quoted_total,
            snapshot_json=json.dumps(snapshot, default=str),
        )
        db.add(row)
        db.commit()
        db.refresh(row)

        try:
            settings = get_active_settings(db)
            if settings["notifications"].get("eventReminders"):
                insert_notification_safe(
                    db,
                    category="travel_update",
                    severity="info",
                    title=f"Customer Proposal Generated: {proposal_ref}",
                    message=f"{payload.template_key.replace('_', ' ').title()} proposal prepared for {payload.customer_name} ({event.source_city} → {event.destination_city}). Payment remains Not Paid.",
                    entity_type="event",
                    entity_id=int(event.id),
                    dedupe_key=f"evt-proposal-{event.id}-{row.id}",
                )
                db.commit()
        except Exception as notif_exc:
            logger.warning("Failed to emit proposal notification: %s", notif_exc)

        return _serialize_proposal(row, pay_status)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Failed to persist Customer Proposal in TiDB: {exc}"
        ) from exc


def update_event_proposal(
    db: Session,
    event_id: int,
    proposal_id: int,
    payload: EventProposalUpdate,
) -> dict[str, Any]:
    ensure_proposal_tables_exist(db)
    row = db.get(EventProposal, proposal_id)
    if row is None or int(row.event_id) != int(event_id):
        raise HTTPException(status_code=404, detail="Customer proposal not found for this event.")

    pay_status, _, _ = _get_effective_event_payment_status(db, event_id)
    if pay_status == "Paid" and payload.proposal_status in ("Proposal Generated", "Awaiting Customer Confirmation"):
        raise HTTPException(
            status_code=409,
            detail="Proposal status cannot revert once the event payment is marked Paid.",
        )

    snap = _safe_json_loads(row.snapshot_json, {})
    if not isinstance(snap, dict):
        snap = {}
    header = snap.setdefault("header", {})
    customer = snap.setdefault("customer", {})

    if payload.template_key is not None:
        row.template_key = payload.template_key
        header["template_key"] = payload.template_key
    if payload.customer_name is not None:
        row.customer_name = payload.customer_name
        customer["customer_name"] = payload.customer_name
    if payload.customer_email is not None:
        row.customer_email = payload.customer_email
        customer["customer_email"] = payload.customer_email
    if payload.customer_phone is not None:
        row.customer_phone = payload.customer_phone
        customer["customer_phone"] = payload.customer_phone
    if payload.personal_message is not None:
        row.personal_message = payload.personal_message
        snap["personal_message"] = payload.personal_message
    if payload.valid_until is not None:
        row.valid_until = payload.valid_until
        header["valid_until"] = _iso_date(payload.valid_until)
    if payload.terms_and_conditions is not None:
        row.terms_and_conditions = payload.terms_and_conditions
        snap["terms_and_conditions"] = payload.terms_and_conditions
    if payload.proposal_status is not None:
        row.proposal_status = payload.proposal_status
        header["proposal_status"] = payload.proposal_status

    row.snapshot_json = json.dumps(snap, default=str)

    try:
        db.commit()
        db.refresh(row)
        return _serialize_proposal(row, pay_status)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Failed to update customer proposal: {exc}"
        ) from exc


def apply_event_payment_update_in_tx(
    db: Session,
    *,
    event: Event,
    payment_status: str | None,
    payment_method: str | None,
    payment_notes: str | None,
    explicit_event_status: str | None,
) -> bool:
    """
    Synchronize event updates and explicit Not Paid -> Paid conversion onto linked booking
    and proposal history inside the active transaction without duplicating records.
    Returns True if a transition into Paid occurred.
    """
    ensure_booking_tables_exist(db)
    ensure_proposal_tables_exist(db)

    prev_pay_status, booking, planner_meta = _get_effective_event_payment_status(db, int(event.id))
    converted_to_paid = False

    if payment_status is not None:
        if prev_pay_status == "Paid" and payment_status != "Paid":
            raise HTTPException(
                status_code=409,
                detail="Paid events and issued Payment Receipts cannot be reverted back to Not Paid or Failed.",
            )

    # Sync modified event fields onto linked FlightBooking if one exists
    if booking is not None:
        booking.source_city = event.source_city
        booking.destination_city = event.destination_city
        booking.departure_date = event.departure_date
        booking.return_date = event.return_date
        if event.organizer_name:
            booking.organizer_name = event.organizer_name

        snap_dict = _safe_json_loads(booking.prediction_snapshot_json, {})
        if not isinstance(snap_dict, dict):
            snap_dict = {}
        snap_dict["event_name"] = event.event_name
        if payment_method:
            snap_dict["payment_method"] = payment_method
        if payment_notes:
            snap_dict["payment_notes"] = payment_notes
        booking.prediction_snapshot_json = json.dumps(snap_dict, default=str)

        if payment_status == "Paid":
            if booking.payment_status != "Verified Paid":
                booking.payment_status = "Paid"
            if booking.booking_status != "Cancelled":
                booking.booking_status = "Confirmed"
            if prev_pay_status != "Paid":
                converted_to_paid = True
        elif payment_status == "Failed":
            if booking.payment_status != "Verified Paid":
                booking.payment_status = "Failed"
                if booking.booking_status != "Cancelled":
                    booking.booking_status = "Payment Failed"
        elif payment_status == "Not Paid":
            if booking.payment_status != "Verified Paid":
                booking.payment_status = "Not Paid"
                if booking.booking_status not in ("Cancelled", "Draft"):
                    booking.booking_status = "Pending Payment"

        booking.qr_payload_hash = _build_qr_payload(
            booking.booking_ref,
            booking.booking_status,
            booking.final_amount_inr,
            booking.departure_date,
        )

    # Update planner_metadata.payment_info if present or setting Paid on standalone Event
    if payment_status is not None or payment_method is not None:
        meta = dict(planner_meta) if isinstance(planner_meta, dict) else {}
        pay_info = meta.get("payment_info") if isinstance(meta.get("payment_info"), dict) else {}
        if payment_status is not None:
            if payment_status == "Paid" and prev_pay_status != "Paid":
                converted_to_paid = True
                pay_info["converted_at"] = datetime.now(timezone.utc).isoformat()
                pay_info["converted_from"] = prev_pay_status
            pay_info["payment_status"] = payment_status
        if payment_method is not None:
            pay_info["payment_method"] = payment_method
        if payment_notes is not None:
            pay_info["payment_notes"] = payment_notes
        meta["payment_info"] = pay_info
        _save_planner_metadata_in_tx(db, int(event.id), meta)

    # Mark all existing proposals for this event Confirmed / Paid while preserving historical snapshots
    if payment_status == "Paid":
        proposals = db.scalars(
            select(EventProposal).where(EventProposal.event_id == int(event.id))
        ).all()
        for prp in proposals:
            prp.proposal_status = "Confirmed / Paid"

        if explicit_event_status is None and event.status == "Planned":
            event.status = "Confirmed"

    return converted_to_paid


def get_event_receipt(db: Session, event_id: int) -> dict[str, Any]:
    """
    Return the authoritative Payment Receipt payload for a Paid event.
    Strictly rejects Not Paid / Failed events so unpaid events can never issue receipts.
    Never creates duplicate events, bookings, expenses, or payments.
    """
    ensure_booking_tables_exist(db)
    ensure_proposal_tables_exist(db)

    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    pay_status, booking, planner_meta = _get_effective_event_payment_status(db, event_id)
    if pay_status != "Paid":
        raise HTTPException(
            status_code=409,
            detail="Payment Receipt cannot be generated while payment status is Not Paid or Failed. Edit the event and mark Payment Status as Paid first.",
        )

    latest_prp = db.scalar(
        select(EventProposal)
        .where(EventProposal.event_id == event_id)
        .order_by(EventProposal.version.desc(), EventProposal.id.desc())
    )

    if booking is not None:
        payments = db.scalars(
            select(BookingPayment)
            .where(BookingPayment.booking_id == int(booking.id))
            .order_by(BookingPayment.id.desc())
        ).all()
        serialized_bk = _serialize_booking(booking, payments)
        return {
            "event_id": int(event.id),
            "event_code": event.event_code,
            "receipt_source": "booking",
            "proposal_ref": latest_prp.proposal_ref if latest_prp else None,
            "booking": serialized_bk,
        }

    # Event-level settlement fallback for legacy/manual Paid events without a FlightBooking row
    meta = planner_meta or {}
    fare_meta = meta.get("fare_summary") if isinstance(meta.get("fare_summary"), dict) else {}
    budget_meta = meta.get("budget_overview") if isinstance(meta.get("budget_overview"), dict) else {}
    pay_info = meta.get("payment_info") if isinstance(meta.get("payment_info"), dict) else {}
    flight_meta = meta.get("flight_schedule") if isinstance(meta.get("flight_schedule"), dict) else {}

    budgets_rows = db.scalars(select(Budget).where(Budget.event_id == event_id)).all()
    allocated_budget = float(sum(Decimal(str(b.allocated_amount)) for b in budgets_rows))
    final_amount = float(
        fare_meta.get("finalEstimatedTotal")
        or budget_meta.get("totalPlannedExpenditure")
        or allocated_budget
        or 0
    )
    pax_count = max(1, int(event.passenger_count or 1))
    unit_fare = float(
        fare_meta.get("activeFarePerPassenger")
        or (round(final_amount / pax_count, 2) if final_amount > 0 else 0)
    )
    base_total = float(fare_meta.get("estimatedTotalGroupFare") or round(unit_fare * pax_count, 2))
    discount_amt = float(fare_meta.get("appliedDiscountTotal") or 0)
    addl_amt = float(fare_meta.get("additionalChargesAmount") or 0)
    receipt_ref = event.event_code
    qr_payload = _build_qr_payload(
        receipt_ref,
        "Confirmed",
        _round_inr(Decimal(str(final_amount))),
        event.departure_date,
    )

    synthetic_booking_view = {
        "id": int(event.id),
        "booking_ref": receipt_ref,
        "receipt_number": f"RCP-{event.event_code}",
        "booking_status": "Confirmed",
        "payment_status": "Paid",
        "payment_method": pay_info.get("payment_method") or "Manual Settlement",
        "booking_source": "EVENT_CONVERSION",
        "event_id": int(event.id),
        "event_name": event.event_name,
        "travel_type": event.travel_type,
        "organizer_name": event.organizer_name or "Primary Organizer",
        "organizer_email": None,
        "organizer_phone": None,
        "source_city": event.source_city,
        "destination_city": event.destination_city,
        "departure_date": _iso_date(event.departure_date),
        "return_date": _iso_date(event.return_date),
        "airline": flight_meta.get("airline") or "Indigo",
        "flight_number": flight_meta.get("flight_number") or "TBD",
        "travel_class": flight_meta.get("travel_class") or "Economy",
        "ticket_count": pax_count,
        "seat_preferences": flight_meta.get("seat_preferences") or [],
        "predicted_fare_per_ticket": unit_fare if unit_fare > 0 else None,
        "unit_fare_inr": unit_fare,
        "fare_source_type": str(fare_meta.get("fareSourceType") or "PLANNING"),
        "base_fare_total_inr": base_total,
        "discount_type": str(fare_meta.get("discountType") or "NONE"),
        "discount_scope": str(fare_meta.get("discountScope") or "PER_PASSENGER"),
        "discount_input_value": float(fare_meta.get("discountInputValue") or 0),
        "discount_amount_inr": discount_amt,
        "additional_charges_inr": addl_amt,
        "additional_charges_note": fare_meta.get("additionalChargesLabel"),
        "final_amount_inr": final_amount,
        "currency": "INR",
        "qr_payload": qr_payload,
        "created_at": _iso_dt(event.created_at),
        "updated_at": _iso_dt(event.updated_at),
    }

    return {
        "event_id": int(event.id),
        "event_code": event.event_code,
        "receipt_source": "event_settlement",
        "proposal_ref": latest_prp.proposal_ref if latest_prp else None,
        "booking": synthetic_booking_view,
    }


def create_unpaid_booking_with_event(db: Session, payload: BookingCreate) -> dict[str, Any]:
    """
    Atomically persist an unpaid Book a Flight trip as ONE Event + ONE linked FlightBooking
    with payment_status='Not Paid' (never creating a receipt or duplicate events).
    """
    ensure_booking_tables_exist(db)
    ensure_proposal_tables_exist(db)

    if payload.demo_payment_status != "Not Paid":
        raise HTTPException(
            status_code=422,
            detail="Unpaid event-linked booking requires demo_payment_status='Not Paid'.",
        )

    # Idempotency guard so double-clicks / retries never duplicate Event or Booking
    if payload.idempotency_key:
        existing_bk = db.scalar(
            select(FlightBooking).where(FlightBooking.idempotency_key == payload.idempotency_key)
        )
        if existing_bk is not None:
            linked_evt = (
                db.get(Event, int(existing_bk.event_id))
                if existing_bk.event_id is not None
                else None
            )
            serialized_bk = _serialize_booking(existing_bk, [])
            if linked_evt is not None:
                from app.services.travel_service import _serialize_event

                return {
                    "event": _serialize_event(db, linked_evt, include_financial_details=True),
                    "booking": serialized_bk,
                }

    snap_input = payload.prediction_snapshot if isinstance(payload.prediction_snapshot, dict) else {}
    claimed_prediction_id = snap_input.get("prediction_id") or snap_input.get("id")
    if payload.fare_source_type != "CATBOOST_PREDICTED" or not claimed_prediction_id:
        raise HTTPException(
            status_code=422,
            detail="Flight bookings must originate from a verified CatBoost fare prediction.",
        )

    verified_snap = verify_prediction_integrity(
        prediction_id=str(claimed_prediction_id),
        source_city=payload.source_city,
        destination_city=payload.destination_city,
        departure_date=_iso_date(payload.departure_date),
        airline=payload.airline,
        flight_number=payload.flight_number,
        travel_class=payload.travel_class,
        departure_time=payload.departure_time,
        arrival_time=payload.arrival_time,
        stops=payload.stops,
        duration_hours=float(payload.duration_hours) if payload.duration_hours is not None else None,
        claimed_price=(
            float(payload.predicted_fare_per_ticket)
            if payload.predicted_fare_per_ticket is not None
            else float(payload.unit_fare_inr)
        ),
    )

    verified_unit_price = Decimal(str(verified_snap["predicted_price"]))
    payload_for_pricing = payload.model_copy(
        update={
            "predicted_fare_per_ticket": verified_unit_price,
            "unit_fare_inr": verified_unit_price,
            "fare_source_type": "CATBOOST_PREDICTED",
        }
    )
    pricing = _compute_verified_pricing(payload_for_pricing)

    travel_type = "GROUP" if payload.ticket_count > 1 or payload.travel_type == "GROUP" else "INDIVIDUAL"
    event_type = "Corporate" if travel_type == "GROUP" else "Individual"
    resolved_event_name = (
        (payload.event_name or "").strip()
        or f"{payload.organizer_name} — {payload.source_city} to {payload.destination_city}"
    )[:200]

    desc_parts = [
        f"Created via Book a Flight (Unpaid Proposal Workflow). Organizer: {payload.organizer_name}."
    ]
    if payload.notes:
        desc_parts.append(payload.notes.strip())

    try:
        # 1. Create ONE Event in events table
        event = Event(
            event_code=f"TMP-{uuid4().hex[:14]}",
            event_name=resolved_event_name,
            event_type=event_type,
            travel_type=travel_type,
            organizer_name=payload.organizer_name,
            source_city=payload.source_city,
            destination_city=payload.destination_city,
            departure_date=payload.departure_date,
            return_date=payload.return_date,
            passenger_count=payload.ticket_count,
            description="\n\n".join(desc_parts),
            status="Planned",
        )
        db.add(event)
        db.flush()
        event.event_code = f"EVT{int(event.id):04d}"

        avg_pax = round(float(pricing["final_amount_inr"]) / max(1, payload.ticket_count), 2)
        planner_meta = {
            "source_workflow": "DIRECT_BOOKING",
            "customer_contact": {
                "organizer_name": payload.organizer_name,
                "organizer_email": payload.organizer_email,
                "organizer_phone": payload.organizer_phone,
            },
            "flight_schedule": {
                "airline": payload.airline,
                "flight_number": payload.flight_number,
                "travel_class": payload.travel_class,
                "departure_time": payload.departure_time,
                "arrival_time": payload.arrival_time,
                "stops": payload.stops,
                "duration_hours": float(payload.duration_hours) if payload.duration_hours is not None else None,
                "seat_preferences": list(payload.seat_preferences or []),
            },
            "prediction_context": verified_snap,
            "fare_summary": {
                "fareSourceType": "CATBOOST_PREDICTED",
                "activeFarePerPassenger": float(pricing["unit_fare_inr"]),
                "passengerCount": int(payload.ticket_count),
                "estimatedTotalGroupFare": float(pricing["base_fare_total_inr"]),
                "discountType": payload.discount_type,
                "discountScope": payload.discount_scope,
                "discountInputValue": float(pricing["discount_input_value"]),
                "appliedDiscountTotal": float(pricing["discount_amount_inr"]),
                "additionalChargesAmount": float(pricing["additional_charges_inr"]),
                "additionalChargesLabel": payload.additional_charges_note,
                "finalEstimatedTotal": float(pricing["final_amount_inr"]),
                "averageFarePerPassenger": avg_pax,
            },
            "passenger_details": [p.model_dump() for p in payload.passenger_details],
            "payment_info": {
                "payment_status": "Not Paid",
                "payment_method": payload.payment_method or "UPI / QR",
            },
        }
        _save_planner_metadata_in_tx(db, int(event.id), planner_meta)

        # 2. Create ONE linked unpaid FlightBooking pointing to event.id
        merged_snapshot = dict(verified_snap)
        merged_snapshot["booking_source"] = "DIRECT_BOOKING"
        merged_snapshot["event_name"] = resolved_event_name
        if payload.payment_method:
            merged_snapshot["payment_method"] = payload.payment_method

        booking = FlightBooking(
            booking_ref=f"TMP-{uuid4().hex[:14].upper()}",
            idempotency_key=payload.idempotency_key,
            booking_status="Pending Payment",
            payment_status="Not Paid",
            payment_provider="demo_workflow",
            travel_type=travel_type,
            organizer_name=payload.organizer_name,
            organizer_email=payload.organizer_email,
            organizer_phone=payload.organizer_phone,
            event_id=int(event.id),
            source_city=payload.source_city,
            destination_city=payload.destination_city,
            departure_date=payload.departure_date,
            return_date=payload.return_date,
            airline=payload.airline,
            flight_number=payload.flight_number,
            travel_class=payload.travel_class,
            departure_time=payload.departure_time,
            arrival_time=payload.arrival_time,
            stops=payload.stops,
            duration_hours=payload.duration_hours,
            ticket_count=payload.ticket_count,
            seat_preferences_json=json.dumps(payload.seat_preferences),
            passenger_details_json=json.dumps([p.model_dump() for p in payload.passenger_details]),
            predicted_fare_per_ticket=verified_unit_price,
            unit_fare_inr=pricing["unit_fare_inr"],
            fare_source_type="CATBOOST_PREDICTED",
            base_fare_total_inr=pricing["base_fare_total_inr"],
            discount_type=payload.discount_type,
            discount_scope=payload.discount_scope,
            discount_input_value=pricing["discount_input_value"],
            discount_amount_inr=pricing["discount_amount_inr"],
            additional_charges_inr=pricing["additional_charges_inr"],
            additional_charges_note=payload.additional_charges_note,
            final_amount_inr=pricing["final_amount_inr"],
            currency="INR",
            qr_payload_hash="PENDING",
            prediction_snapshot_json=json.dumps(merged_snapshot, default=str),
            notes=payload.notes,
        )
        db.add(booking)
        db.flush()

        final_ref = _format_booking_ref(int(booking.id))
        booking.booking_ref = final_ref
        booking.qr_payload_hash = _build_qr_payload(
            final_ref,
            "Pending Payment",
            pricing["final_amount_inr"],
            payload.departure_date,
        )

        db.commit()
        db.refresh(event)
        db.refresh(booking)

        from app.services.travel_service import _serialize_event, invalidate_notification_sync_cache

        invalidate_notification_sync_cache()
        return {
            "event": _serialize_event(db, event, include_financial_details=True),
            "booking": _serialize_booking(booking, []),
        }
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        if payload.idempotency_key:
            existing_bk = db.scalar(
                select(FlightBooking).where(
                    FlightBooking.idempotency_key == payload.idempotency_key
                )
            )
            if existing_bk is not None and existing_bk.event_id is not None:
                linked_evt = db.get(Event, int(existing_bk.event_id))
                if linked_evt is not None:
                    from app.services.travel_service import _serialize_event

                    return {
                        "event": _serialize_event(db, linked_evt, include_financial_details=True),
                        "booking": _serialize_booking(existing_bk, []),
                    }
        raise HTTPException(
            status_code=409, detail=f"Booking/Event conflict detected: {exc.orig}"
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Failed to persist unpaid Event & Booking in TiDB: {exc}"
        ) from exc
