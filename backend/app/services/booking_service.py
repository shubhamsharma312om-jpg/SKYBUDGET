"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import hmac
import json
import math
from typing import Any
from uuid import uuid4

import httpx
from fastapi import HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_payment_gateway_settings
from app.models.booking import BookingPayment, FlightBooking
from app.models.travel import Event
from app.schemas.booking import (
    BookingCreate,
    BookingUpdate,
    PaymentInitiateRequest,
    PaymentVerifyRequest,
)
from app.services.catboost_service import verify_prediction_integrity

_BOOKING_TABLES_READY = False


def _round_inr(val: Decimal | float | int) -> Decimal:
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _to_float(val: Decimal | float | int | None) -> float | None:
    if val is None:
        return None
    return float(_round_inr(val))


def _iso_date(val: Any) -> str | None:
    if val is None:
        return None
    if hasattr(val, "isoformat"):
        return val.isoformat()[:10]
    return str(val)


def _iso_dt(val: Any) -> str | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        if val.tzinfo is None:
            return val.replace(tzinfo=timezone.utc).isoformat()
        return val.isoformat()
    return str(val)


def ensure_booking_tables_exist(db: Session) -> None:
    """Create flight_bookings & booking_payments non-destructively if absent."""
    global _BOOKING_TABLES_READY
    if _BOOKING_TABLES_READY:
        return
    bind = db.get_bind()
    FlightBooking.__table__.create(bind=bind, checkfirst=True)
    BookingPayment.__table__.create(bind=bind, checkfirst=True)
    _BOOKING_TABLES_READY = True


def _format_booking_ref(row_id: int) -> str:
    return f"SKY-BK-{row_id:05d}"


def _build_qr_payload(booking_ref: str, status: str, final_amount: Decimal, dep_date: Any) -> str:
    status_short = {
        "Draft": "DRF",
        "Pending Payment": "PND",
        "Payment Failed": "FAL",
        "Confirmed": "CNF",
        "Cancelled": "CAN",
    }.get(status, "UNK")
    raw = f"{booking_ref}|{_iso_date(dep_date)}|{float(final_amount):.2f}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:10].upper()
    # Keep <= 78 bytes for pure-JS QR Version 4-L compatibility
    payload = f"SB|{booking_ref}|{status_short}|INR{float(final_amount):.2f}|{digest}"
    return payload[:78]


def _safe_json_loads(raw: str | None, fallback: Any) -> Any:
    if not raw:
        return fallback
    try:
        parsed = json.loads(raw)
        return parsed
    except Exception:
        return fallback


def _serialize_payment(p: BookingPayment) -> dict[str, Any]:
    return {
        "id": int(p.id),
        "booking_id": int(p.booking_id),
        "provider": p.provider,
        "status": p.status,
        "amount_inr": float(_round_inr(p.amount_inr)),
        "currency": p.currency,
        "provider_order_id": p.provider_order_id,
        "provider_payment_id": p.provider_payment_id,
        "failure_reason": p.failure_reason,
        "created_at": _iso_dt(p.created_at),
        "updated_at": _iso_dt(p.updated_at),
    }


def _serialize_booking(
    booking: FlightBooking,
    payments: list[BookingPayment] | None = None,
) -> dict[str, Any]:
    seat_prefs = _safe_json_loads(booking.seat_preferences_json, [])
    pax_details = _safe_json_loads(booking.passenger_details_json, [])
    pred_snapshot = _safe_json_loads(booking.prediction_snapshot_json, None)
    serialized_payments = [_serialize_payment(p) for p in (payments or [])]
    snap_dict = pred_snapshot if isinstance(pred_snapshot, dict) else {}

    booking_source = snap_dict.get("booking_source") or (
        "EVENT_PLANNER" if booking.event_id is not None else "DIRECT_BOOKING"
    )
    event_name = snap_dict.get("event_name")
    payment_method = snap_dict.get("payment_method") or (
        None if booking.payment_provider in (None, "demo_workflow", "unconfigured") else booking.payment_provider
    )
    receipt_meta = snap_dict.get("receipt_meta")
    is_demo_payment = booking.payment_provider in (None, "demo_workflow", "unconfigured")
    receipt_number = f"SKY-RCP-{int(booking.id):05d}"

    return {
        "id": int(booking.id),
        "booking_ref": booking.booking_ref,
        "receipt_number": receipt_number,
        "booking_source": booking_source,
        "event_name": event_name,
        "booking_status": booking.booking_status,
        "payment_status": booking.payment_status,
        "payment_method": payment_method,
        "is_demo_payment": is_demo_payment,
        "travel_type": booking.travel_type,
        "organizer_name": booking.organizer_name,
        "organizer_email": booking.organizer_email,
        "organizer_phone": booking.organizer_phone,
        "event_id": int(booking.event_id) if booking.event_id is not None else None,
        "source_city": booking.source_city,
        "destination_city": booking.destination_city,
        "departure_date": _iso_date(booking.departure_date),
        "return_date": _iso_date(booking.return_date),
        "airline": booking.airline,
        "flight_number": booking.flight_number,
        "travel_class": booking.travel_class,
        "departure_time": booking.departure_time,
        "arrival_time": booking.arrival_time,
        "stops": booking.stops,
        "duration_hours": float(booking.duration_hours) if booking.duration_hours is not None else None,
        "ticket_count": int(booking.ticket_count),
        "seat_preferences": seat_prefs if isinstance(seat_prefs, list) else [],
        "passenger_details": pax_details if isinstance(pax_details, list) else [],
        "predicted_fare_per_ticket": _to_float(booking.predicted_fare_per_ticket),
        "unit_fare_inr": _to_float(booking.unit_fare_inr),
        "fare_source_type": booking.fare_source_type,
        "base_fare_total_inr": _to_float(booking.base_fare_total_inr),
        "discount_type": booking.discount_type,
        "discount_scope": booking.discount_scope,
        "discount_input_value": _to_float(booking.discount_input_value),
        "discount_amount_inr": _to_float(booking.discount_amount_inr),
        "additional_charges_inr": _to_float(booking.additional_charges_inr),
        "additional_charges_note": booking.additional_charges_note,
        "final_amount_inr": _to_float(booking.final_amount_inr),
        "currency": booking.currency,
        "payment_provider": booking.payment_provider,
        "payment_order_ref": booking.payment_order_ref,
        "payment_txn_ref": booking.payment_txn_ref,
        "payment_verified_at": _iso_dt(booking.payment_verified_at),
        "is_payment_verified": booking.payment_status == "Verified Paid"
        and booking.booking_status == "Confirmed",
        "qr_payload": booking.qr_payload_hash,
        "prediction_snapshot": pred_snapshot,
        "receipt_meta": receipt_meta,
        "notes": booking.notes,
        "payments": serialized_payments,
        "created_at": _iso_dt(booking.created_at),
        "updated_at": _iso_dt(booking.updated_at),
    }


def _compute_verified_pricing(payload: BookingCreate) -> dict[str, Decimal]:
    unit_fare = _round_inr(
        payload.predicted_fare_per_ticket
        if payload.fare_source_type == "CATBOOST_PREDICTED"
        and payload.predicted_fare_per_ticket is not None
        else payload.unit_fare_inr
    )
    if unit_fare <= Decimal("0"):
        raise HTTPException(status_code=422, detail="Unit fare per ticket must exceed ₹0.00.")

    tickets = Decimal(str(payload.ticket_count))
    base_total = _round_inr(unit_fare * tickets)

    discount_val = _round_inr(payload.discount_input_value)
    discount_amount = Decimal("0.00")

    if payload.discount_type == "PERCENTAGE":
        if discount_val > Decimal("100.00"):
            raise HTTPException(
                status_code=422, detail="Percentage discount cannot exceed 100%."
            )
        pct = discount_val / Decimal("100")
        if payload.discount_scope == "PER_PASSENGER":
            per_pax_disc = _round_inr(unit_fare * pct)
            discount_amount = _round_inr(per_pax_disc * tickets)
        else:
            discount_amount = _round_inr(base_total * pct)
    elif payload.discount_type == "FIXED_INR":
        if payload.discount_scope == "PER_PASSENGER":
            if discount_val > unit_fare:
                raise HTTPException(
                    status_code=422,
                    detail="Per-ticket fixed discount cannot exceed unit ticket fare.",
                )
            discount_amount = _round_inr(discount_val * tickets)
        else:
            if discount_val > base_total:
                raise HTTPException(
                    status_code=422,
                    detail="Group fixed discount cannot exceed total base fare.",
                )
            discount_amount = _round_inr(discount_val)

    if discount_amount > base_total:
        discount_amount = base_total

    additional_charges = _round_inr(payload.additional_charges_inr)
    final_amount = _round_inr(max(Decimal("0.00"), base_total - discount_amount + additional_charges))

    return {
        "unit_fare_inr": unit_fare,
        "base_fare_total_inr": base_total,
        "discount_input_value": discount_val if payload.discount_type != "NONE" else Decimal("0.00"),
        "discount_amount_inr": discount_amount,
        "additional_charges_inr": additional_charges,
        "final_amount_inr": final_amount,
    }


def get_payment_gateway_status() -> dict[str, Any]:
    cfg = get_payment_gateway_settings()
    return {
        "payment_configured": cfg.is_configured,
        "provider": cfg.provider if cfg.is_configured else None,
        "merchant_upi_id": cfg.merchant_upi_id,
        "supports_server_verification": cfg.is_razorpay_configured,
        "mode": "live_gateway_configured" if cfg.is_configured else "demonstration_workflow",
        "message": (
            f"Payment gateway provider '{cfg.provider}' is configured for server-side checkout and verification."
            if cfg.is_configured
            else "Demonstration payment mode active. Authorized users may set payment status manually; no real funds are transferred."
        ),
    }


def list_bookings(
    db: Session,
    search: str | None = None,
    status: str | None = None,
    payment_status: str | None = None,
    travel_type: str | None = None,
    sort_by: str = "created_desc",
    page: int = 1,
    page_size: int = 12,
) -> dict[str, Any]:
    try:
        ensure_booking_tables_exist(db)
        stmt = select(FlightBooking)

        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    FlightBooking.booking_ref.ilike(term),
                    FlightBooking.source_city.ilike(term),
                    FlightBooking.destination_city.ilike(term),
                    FlightBooking.organizer_name.ilike(term),
                    FlightBooking.airline.ilike(term),
                    FlightBooking.flight_number.ilike(term),
                )
            )

        if status and status.strip() and status.strip().lower() != "all":
            stmt = stmt.where(FlightBooking.booking_status == status.strip())

        if payment_status and payment_status.strip() and payment_status.strip().lower() != "all":
            stmt = stmt.where(FlightBooking.payment_status == payment_status.strip())

        if travel_type and travel_type.strip() and travel_type.strip().lower() != "all":
            stmt = stmt.where(FlightBooking.travel_type == travel_type.strip().upper())

        total = int(
            db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        )

        if sort_by == "departure_asc":
            stmt = stmt.order_by(FlightBooking.departure_date.asc(), FlightBooking.id.desc())
        elif sort_by == "amount_desc":
            stmt = stmt.order_by(FlightBooking.final_amount_inr.desc(), FlightBooking.id.desc())
        elif sort_by == "amount_asc":
            stmt = stmt.order_by(FlightBooking.final_amount_inr.asc(), FlightBooking.id.desc())
        else:
            stmt = stmt.order_by(FlightBooking.created_at.desc(), FlightBooking.id.desc())

        safe_page_size = max(1, min(page_size, 100))
        total_pages = max(1, math.ceil(total / safe_page_size)) if total > 0 else 1
        safe_page = max(1, min(page, total_pages))
        offset = (safe_page - 1) * safe_page_size

        rows = db.scalars(stmt.offset(offset).limit(safe_page_size)).all()
        booking_ids = [int(b.id) for b in rows]

        payments_by_booking: dict[int, list[BookingPayment]] = {bid: [] for bid in booking_ids}
        if booking_ids:
            payment_rows = db.scalars(
                select(BookingPayment)
                .where(BookingPayment.booking_id.in_(booking_ids))
                .order_by(BookingPayment.created_at.desc())
            ).all()
            for p in payment_rows:
                payments_by_booking.setdefault(int(p.booking_id), []).append(p)

        return {
            "items": [
                _serialize_booking(b, payments_by_booking.get(int(b.id), []))
                for b in rows
            ],
            "total": total,
            "page": safe_page,
            "page_size": safe_page_size,
            "total_pages": total_pages,
            "payment_gateway": get_payment_gateway_status(),
        }
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=503, detail=f"Failed to query bookings from TiDB: {exc}"
        ) from exc


def get_booking_by_id(db: Session, booking_id: int) -> dict[str, Any]:
    ensure_booking_tables_exist(db)
    booking = db.get(FlightBooking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Flight booking not found.")
    payments = db.scalars(
        select(BookingPayment)
        .where(BookingPayment.booking_id == booking.id)
        .order_by(BookingPayment.created_at.desc())
    ).all()
    return _serialize_booking(booking, list(payments))


def create_booking(db: Session, payload: BookingCreate) -> dict[str, Any]:
    ensure_booking_tables_exist(db)
    try:
        if payload.idempotency_key:
            existing = db.scalar(
                select(FlightBooking).where(
                    FlightBooking.idempotency_key == payload.idempotency_key
                )
            )
            if existing is not None:
                return get_booking_by_id(db, int(existing.id))

        if payload.event_id is not None:
            event_row = db.get(Event, payload.event_id)
            if event_row is None:
                raise HTTPException(status_code=404, detail="Referenced event not found.")

        snap_input = payload.prediction_snapshot if isinstance(payload.prediction_snapshot, dict) else {}
        claimed_prediction_id = snap_input.get("prediction_id") or snap_input.get("id")
        if payload.fare_source_type != "CATBOOST_PREDICTED" or not claimed_prediction_id:
            raise HTTPException(
                status_code=422,
                detail=(
                    "A verified CatBoost airfare prediction (with prediction_id) is required to create a booking."
                ),
            )

        claimed_unit = float(payload.unit_fare_inr)
        claimed_pred = (
            float(payload.predicted_fare_per_ticket)
            if payload.predicted_fare_per_ticket is not None
            else None
        )
        if claimed_pred is None or abs(claimed_unit - claimed_pred) > 0.05:
            raise HTTPException(
                status_code=422,
                detail="Booking unit fare must match the verified CatBoost predicted fare per passenger.",
            )

        verified_record = verify_prediction_integrity(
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
            duration_hours=(
                float(payload.duration_hours) if payload.duration_hours is not None else None
            ),
            claimed_price=claimed_unit,
            context_label="booking",
        )

        # Ensure snapshot flight fields cannot silently differ from verified CatBoost record
        if isinstance(snap_input, dict) and snap_input:
            snap_dep = str(snap_input.get("departure_date") or "").strip()[:10]
            if snap_dep and snap_dep != _iso_date(payload.departure_date):
                raise HTTPException(
                    status_code=422,
                    detail="Prediction snapshot departure date does not match booking departure date.",
                )
            for snap_key, expected_val in (
                ("source_city", verified_record.get("source_city")),
                ("destination_city", verified_record.get("destination_city")),
                ("airline", verified_record.get("airline")),
                ("flight", verified_record.get("flight")),
                ("departure_time", verified_record.get("departure_time")),
                ("arrival_time", verified_record.get("arrival_time")),
                ("class", verified_record.get("class")),
                ("stops", verified_record.get("stops")),
            ):
                snap_val = snap_input.get(snap_key)
                if snap_val is not None and str(snap_val).strip().lower() != str(expected_val or "").strip().lower():
                    raise HTTPException(
                        status_code=422,
                        detail=f"Prediction snapshot '{snap_key}' was altered and does not match verified CatBoost history.",
                    )
            if snap_input.get("predicted_price") is not None:
                if abs(float(snap_input["predicted_price"]) - float(verified_record.get("predicted_price") or 0)) > 0.05:
                    raise HTTPException(
                        status_code=422,
                        detail="Prediction snapshot 'predicted_price' was altered and does not match verified CatBoost history.",
                    )
            if snap_input.get("duration") is not None:
                if abs(float(snap_input["duration"]) - float(verified_record.get("duration") or 0)) > 0.02:
                    raise HTTPException(
                        status_code=422,
                        detail="Prediction snapshot 'duration' was altered and does not match verified CatBoost history.",
                    )

        pricing = _compute_verified_pricing(payload)
        demo_status = payload.demo_payment_status or "Not Paid"
        if payload.save_as_draft:
            initial_booking_status = "Draft"
            initial_payment_status = "Not Paid"
        elif demo_status == "Paid":
            initial_booking_status = "Confirmed"
            initial_payment_status = "Paid"
        elif demo_status == "Failed":
            initial_booking_status = "Payment Failed"
            initial_payment_status = "Failed"
        else:
            initial_booking_status = "Pending Payment"
            initial_payment_status = "Not Paid"

        merged_snapshot: dict[str, Any] = (
            dict(payload.prediction_snapshot)
            if isinstance(payload.prediction_snapshot, dict)
            else {}
        )
        merged_snapshot["booking_source"] = payload.booking_source
        if payload.event_name:
            merged_snapshot["event_name"] = payload.event_name
        if payload.payment_method:
            merged_snapshot["payment_method"] = payload.payment_method
        if payload.receipt_meta is not None:
            merged_snapshot["receipt_meta"] = payload.receipt_meta

        temp_ref = f"TMP-{uuid4().hex[:14].upper()}"
        booking = FlightBooking(
            booking_ref=temp_ref,
            idempotency_key=payload.idempotency_key,
            booking_status=initial_booking_status,
            payment_status=initial_payment_status,
            payment_provider="demo_workflow",
            travel_type=payload.travel_type,
            organizer_name=payload.organizer_name,
            organizer_email=payload.organizer_email,
            organizer_phone=payload.organizer_phone,
            event_id=payload.event_id,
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
            passenger_details_json=json.dumps(
                [p.model_dump() for p in payload.passenger_details]
            ),
            predicted_fare_per_ticket=(
                _round_inr(payload.predicted_fare_per_ticket)
                if payload.predicted_fare_per_ticket is not None
                else None
            ),
            unit_fare_inr=pricing["unit_fare_inr"],
            fare_source_type=payload.fare_source_type,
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
            prediction_snapshot_json=(
                json.dumps(merged_snapshot) if merged_snapshot else None
            ),
            notes=payload.notes,
        )
        db.add(booking)
        db.flush()

        final_ref = _format_booking_ref(int(booking.id))
        booking.booking_ref = final_ref
        booking.qr_payload_hash = _build_qr_payload(
            final_ref,
            initial_booking_status,
            pricing["final_amount_inr"],
            payload.departure_date,
        )

        db.commit()
        db.refresh(booking)
        return _serialize_booking(booking, [])
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        if payload.idempotency_key:
            existing = db.scalar(
                select(FlightBooking).where(
                    FlightBooking.idempotency_key == payload.idempotency_key
                )
            )
            if existing is not None:
                return get_booking_by_id(db, int(existing.id))
        raise HTTPException(
            status_code=409, detail=f"Booking conflict detected: {exc.orig}"
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Failed to persist flight booking in TiDB: {exc}"
        ) from exc


def update_booking(
    db: Session, booking_id: int, payload: BookingUpdate
) -> dict[str, Any]:
    ensure_booking_tables_exist(db)
    booking = db.get(FlightBooking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Flight booking not found.")

    try:
        if payload.booking_status is not None:
            if booking.booking_status == "Confirmed" and payload.booking_status == "Draft":
                raise HTTPException(
                    status_code=409,
                    detail="Confirmed bookings cannot be reverted to Draft.",
                )
            booking.booking_status = payload.booking_status

        if payload.demo_payment_status is not None and booking.payment_status != "Verified Paid":
            if payload.demo_payment_status == "Paid":
                booking.payment_status = "Paid"
                if booking.booking_status != "Cancelled":
                    booking.booking_status = "Confirmed"
            elif payload.demo_payment_status == "Failed":
                booking.payment_status = "Failed"
                if booking.booking_status != "Cancelled":
                    booking.booking_status = "Payment Failed"
            else:
                booking.payment_status = "Not Paid"
                if booking.booking_status not in ("Cancelled", "Draft"):
                    booking.booking_status = "Pending Payment"

        if payload.payment_method is not None:
            snap_dict = _safe_json_loads(booking.prediction_snapshot_json, {})
            if not isinstance(snap_dict, dict):
                snap_dict = {}
            snap_dict["payment_method"] = payload.payment_method
            booking.prediction_snapshot_json = json.dumps(snap_dict)

        if payload.organizer_name is not None:
            booking.organizer_name = payload.organizer_name
        if payload.organizer_email is not None:
            booking.organizer_email = payload.organizer_email
        if payload.organizer_phone is not None:
            booking.organizer_phone = payload.organizer_phone
        if payload.notes is not None:
            booking.notes = payload.notes
        if payload.seat_preferences is not None:
            if len(payload.seat_preferences) > booking.ticket_count:
                raise HTTPException(
                    status_code=422,
                    detail=f"Seat preferences ({len(payload.seat_preferences)}) exceed ticket count ({booking.ticket_count}).",
                )
            booking.seat_preferences_json = json.dumps(payload.seat_preferences)

        booking.qr_payload_hash = _build_qr_payload(
            booking.booking_ref,
            booking.booking_status,
            booking.final_amount_inr,
            booking.departure_date,
        )

        db.commit()
        db.refresh(booking)
        return get_booking_by_id(db, int(booking.id))
    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Failed to update booking: {exc}"
        ) from exc


def delete_booking(db: Session, booking_id: int) -> JSONResponse | dict[str, Any]:
    ensure_booking_tables_exist(db)
    booking = db.get(FlightBooking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Flight booking not found.")

    if booking.payment_status == "Verified Paid" and booking.booking_status == "Confirmed":
        raise HTTPException(
            status_code=409,
            detail="Confirmed paid bookings cannot be deleted. Cancel the booking instead.",
        )

    try:
        ref = booking.booking_ref
        db.delete(booking)
        db.commit()
        return {"deleted": True, "id": booking_id, "booking_ref": ref}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Failed to delete booking: {exc}"
        ) from exc


def initiate_booking_payment(
    db: Session, booking_id: int, payload: PaymentInitiateRequest
) -> dict[str, Any]:
    ensure_booking_tables_exist(db)
    booking = db.get(FlightBooking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Flight booking not found.")

    if booking.booking_status == "Cancelled":
        raise HTTPException(
            status_code=409, detail="Cannot initiate payment for a cancelled booking."
        )
    if booking.payment_status == "Verified Paid" and booking.booking_status == "Confirmed":
        raise HTTPException(
            status_code=409,
            detail="This booking already has a verified payment and cannot be charged again.",
        )

    if payload.idempotency_key:
        existing_payment = db.scalar(
            select(BookingPayment).where(
                BookingPayment.idempotency_key == payload.idempotency_key
            )
        )
        if existing_payment is not None:
            return {
                "payment_configured": existing_payment.provider != "unconfigured",
                "provider": None
                if existing_payment.provider == "unconfigured"
                else existing_payment.provider,
                "payment": _serialize_payment(existing_payment),
                "booking": get_booking_by_id(db, booking_id),
                "message": existing_payment.failure_reason
                or "Existing payment initiation returned without duplicate submission.",
            }

    cfg = get_payment_gateway_settings()

    try:
        if not cfg.is_razorpay_configured:
            reason = (
                "No live payment gateway credentials are configured on the server. "
                "Your booking remains persisted in TiDB as Pending Payment without creating a fake transaction ID."
            )
            attempt = BookingPayment(
                booking_id=int(booking.id),
                idempotency_key=payload.idempotency_key,
                provider="unconfigured",
                status="Provider Unconfigured",
                amount_inr=booking.final_amount_inr,
                currency=booking.currency,
                failure_reason=reason,
            )
            booking.booking_status = "Pending Payment"
            booking.payment_status = "Provider Unconfigured"
            booking.qr_payload_hash = _build_qr_payload(
                booking.booking_ref,
                booking.booking_status,
                booking.final_amount_inr,
                booking.departure_date,
            )
            db.add(attempt)
            db.commit()
            db.refresh(attempt)
            return {
                "payment_configured": False,
                "provider": None,
                "requires_gateway_configuration": True,
                "payment": _serialize_payment(attempt),
                "booking": get_booking_by_id(db, int(booking.id)),
                "message": reason,
            }

        amount_paise = int(_round_inr(booking.final_amount_inr) * 100)
        if amount_paise <= 0:
            raise HTTPException(
                status_code=422, detail="Payable amount must be greater than ₹0.00."
            )

        order_req_payload = {
            "amount": amount_paise,
            "currency": booking.currency or "INR",
            "receipt": booking.booking_ref,
            "notes": {
                "booking_ref": booking.booking_ref,
                "route": f"{booking.source_city} to {booking.destination_city}",
            },
        }
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                "https://api.razorpay.com/v1/orders",
                auth=(cfg.razorpay_key_id or "", cfg.razorpay_key_secret or ""),
                json=order_req_payload,
            )

        if resp.status_code not in (200, 201):
            fail_msg = f"Payment provider rejected order creation (HTTP {resp.status_code})."
            attempt = BookingPayment(
                booking_id=int(booking.id),
                idempotency_key=payload.idempotency_key,
                provider="razorpay",
                status="Payment Failed",
                amount_inr=booking.final_amount_inr,
                currency=booking.currency,
                failure_reason=fail_msg,
            )
            booking.booking_status = "Payment Failed"
            booking.payment_status = "Failed"
            db.add(attempt)
            db.commit()
            raise HTTPException(status_code=502, detail=fail_msg)

        order_data = resp.json()
        provider_order_id = str(order_data.get("id") or "")
        attempt = BookingPayment(
            booking_id=int(booking.id),
            idempotency_key=payload.idempotency_key,
            provider="razorpay",
            status="Pending Payment",
            amount_inr=booking.final_amount_inr,
            currency=booking.currency,
            provider_order_id=provider_order_id,
            verification_metadata_json=json.dumps({"order_status": order_data.get("status")}),
        )
        booking.booking_status = "Pending Payment"
        booking.payment_status = "Pending Verification"
        booking.payment_provider = "razorpay"
        booking.payment_order_ref = provider_order_id
        db.add(attempt)
        db.commit()
        db.refresh(attempt)

        return {
            "payment_configured": True,
            "provider": "razorpay",
            "checkout_params": {
                "key_id": cfg.razorpay_key_id,
                "order_id": provider_order_id,
                "amount_paise": amount_paise,
                "currency": booking.currency or "INR",
                "name": "SKYBUDGET Travel Booking",
                "description": f"{booking.booking_ref}: {booking.source_city} to {booking.destination_city}",
            },
            "payment": _serialize_payment(attempt),
            "booking": get_booking_by_id(db, int(booking.id)),
            "message": "Server-side payment order created. Complete payment and verify server-side.",
        }
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503, detail=f"Payment initiation database error: {exc}"
        ) from exc


def verify_booking_payment(
    db: Session, booking_id: int, payload: PaymentVerifyRequest
) -> dict[str, Any]:
    ensure_booking_tables_exist(db)
    booking = db.get(FlightBooking, booking_id)
    if booking is None:
        raise HTTPException(status_code=404, detail="Flight booking not found.")

    if booking.payment_status == "Verified Paid" and booking.booking_status == "Confirmed":
        return {
            "verified": True,
            "booking": get_booking_by_id(db, int(booking.id)),
            "message": "Payment was already verified for this booking.",
        }

    cfg = get_payment_gateway_settings()
    if not cfg.is_razorpay_configured or not cfg.razorpay_key_secret:
        raise HTTPException(
            status_code=503,
            detail="Payment verification failed: no payment gateway secret is configured on the server.",
        )

    expected_sig = hmac.new(
        cfg.razorpay_key_secret.encode("utf-8"),
        f"{payload.provider_order_id}|{payload.provider_payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected_sig, payload.provider_signature.strip()):
        attempt = BookingPayment(
            booking_id=int(booking.id),
            provider="razorpay",
            status="Payment Failed",
            amount_inr=booking.final_amount_inr,
            currency=booking.currency,
            provider_order_id=payload.provider_order_id,
            provider_payment_id=payload.provider_payment_id,
            failure_reason="Payment gateway cryptographic signature mismatch.",
        )
        booking.booking_status = "Payment Failed"
        booking.payment_status = "Failed"
        db.add(attempt)
        db.commit()
        raise HTTPException(
            status_code=400, detail="Payment signature verification failed."
        )

    now = datetime.now(timezone.utc)
    attempt = BookingPayment(
        booking_id=int(booking.id),
        provider="razorpay",
        status="Verified",
        amount_inr=booking.final_amount_inr,
        currency=booking.currency,
        provider_order_id=payload.provider_order_id,
        provider_payment_id=payload.provider_payment_id,
        verification_metadata_json=json.dumps({"verified_at": now.isoformat()}),
    )
    booking.booking_status = "Confirmed"
    booking.payment_status = "Verified Paid"
    booking.payment_provider = "razorpay"
    booking.payment_order_ref = payload.provider_order_id
    booking.payment_txn_ref = payload.provider_payment_id
    booking.payment_verified_at = now
    booking.qr_payload_hash = _build_qr_payload(
        booking.booking_ref,
        "Confirmed",
        booking.final_amount_inr,
        booking.departure_date,
    )
    db.add(attempt)
    db.commit()
    return {
        "verified": True,
        "booking": get_booking_by_id(db, int(booking.id)),
        "message": "Payment signature verified by server. Booking is Confirmed.",
    }
