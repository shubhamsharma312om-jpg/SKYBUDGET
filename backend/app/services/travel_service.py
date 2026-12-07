"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date, datetime
import json
import logging
import time
from typing import Any
from uuid import uuid4
from fastapi import HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import asc, desc, exists, func, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.travel import AppSetting, Budget, Event, EventPassenger, Expense, Passenger
from app.schemas.travel import (
    BudgetCreate,
    BudgetUpdate,
    EventCreate,
    EventPassengerAssignRequest,
    EventQuotationCreate,
    EventUpdate,
    ExpenseCreate,
    ExpenseUpdate,
    PassengerCreate,
    PassengerUpdate,
    normalize_event_status,
)
from app.services.catboost_service import verify_prediction_integrity
from app.services.settings_notifications_service import (
    _format_inr,
    compute_budget_financials,
    get_active_settings,
    insert_notification_safe,
    invalidate_notification_sync_cache,
)
from app.services.catboost_service import verify_prediction_integrity

logger = logging.getLogger("skybudget.travel")


def _format_passenger_code(row_id: int) -> str:
    return f"P{row_id:04d}"


def _format_event_code(row_id: int) -> str:
    return f"EVT{row_id:04d}"


def _format_budget_code(row_id: int) -> str:
    return f"BDG{row_id:04d}"


def _format_expense_code(row_id: int) -> str:
    return f"EXP{row_id:04d}"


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


def _passenger_base_dict(p: Passenger) -> dict[str, Any]:
    return {
        "id": int(p.id),
        "passenger_code": p.passenger_code,
        "full_name": p.full_name,
        "email": p.email,
        "phone": p.phone,
        "gender": p.gender,
        "date_of_birth": _iso_date(p.date_of_birth),
        "preferred_airline": p.preferred_airline,
        "preferred_class": p.preferred_class,
        "seed_tag": p.seed_tag,
        "created_at": _iso_dt(p.created_at),
        "updated_at": _iso_dt(p.updated_at),
    }


def _check_passenger_duplicates(
    db: Session,
    *,
    full_name: str,
    email: str | None,
    phone: str | None,
    exclude_id: int | None = None,
) -> None:
    if email:
        q = select(Passenger).where(func.lower(Passenger.email) == func.lower(email))
        if exclude_id is not None:
            q = q.where(Passenger.id != exclude_id)
        existing = db.scalar(q.limit(1))
        if existing is not None:
            raise HTTPException(
                status_code=409,
                detail=f"A passenger with email '{email}' is already registered ({existing.passenger_code}).",
            )

    if phone:
        q = select(Passenger).where(
            func.lower(Passenger.full_name) == func.lower(full_name),
            Passenger.phone == phone,
        )
        if exclude_id is not None:
            q = q.where(Passenger.id != exclude_id)
        existing = db.scalar(q.limit(1))
        if existing is not None:
            raise HTTPException(
                status_code=409,
                detail=f"Passenger '{full_name}' with phone '{phone}' is already registered ({existing.passenger_code}).",
            )


def _create_passenger_in_tx(db: Session, payload: PassengerCreate) -> Passenger:
    _check_passenger_duplicates(
        db,
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        exclude_id=None,
    )
    passenger = Passenger(
        passenger_code=f"TMP-{uuid4().hex[:14]}",
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        gender=payload.gender,
        date_of_birth=payload.date_of_birth,
        preferred_airline=payload.preferred_airline,
        preferred_class=payload.preferred_class,
    )
    db.add(passenger)
    db.flush()
    passenger.passenger_code = _format_passenger_code(int(passenger.id))
    db.flush()
    return passenger


def _serialize_passenger(
    db: Session, passenger: Passenger, include_full_details: bool = False
) -> dict[str, Any]:
    event_link_count_subq = (
        select(func.count(EventPassenger.id))
        .where(EventPassenger.event_id == Event.id)
        .correlate(Event)
        .scalar_subquery()
    )
    event_rows = db.execute(
        select(Event, event_link_count_subq.label("assigned_passengers_count"))
        .join(EventPassenger, EventPassenger.event_id == Event.id)
        .where(EventPassenger.passenger_id == passenger.id)
        .order_by(Event.departure_date.asc(), Event.id.desc())
    ).all()

    today_iso = datetime.utcnow().date().isoformat()
    current_count = 0
    upcoming_count = 0
    completed_count = 0
    cancelled_count = 0
    has_individual_event = False
    has_group_event = False

    assigned_events: list[dict[str, Any]] = []
    for evt, link_cnt in event_rows:
        try:
            st = normalize_event_status(evt.status, "Planned")
        except ValueError:
            st = evt.status or "Planned"
        dep_iso = _iso_date(evt.departure_date) or ""
        if evt.travel_type == "INDIVIDUAL":
            has_individual_event = True
        if evt.travel_type == "GROUP":
            has_group_event = True

        if st == "Cancelled":
            cancelled_count += 1
        elif st == "Completed":
            completed_count += 1
        elif st == "Ongoing":
            current_count += 1
        elif not dep_iso or dep_iso >= today_iso or st in ("Planned", "Confirmed"):
            upcoming_count += 1

        assigned_events.append(
            {
                "id": int(evt.id),
                "event_code": evt.event_code,
                "event_name": evt.event_name,
                "event_type": evt.event_type,
                "travel_type": evt.travel_type,
                "organizer_name": evt.organizer_name,
                "source_city": evt.source_city,
                "destination_city": evt.destination_city,
                "departure_date": dep_iso,
                "return_date": _iso_date(evt.return_date),
                "passenger_count": int(evt.passenger_count),
                "description": evt.description,
                "status": st,
                "seed_tag": evt.seed_tag,
                "created_at": _iso_dt(evt.created_at),
                "updated_at": _iso_dt(evt.updated_at),
                "assigned_passengers_count": int(link_cnt or 0),
            }
        )

    indiv_row = db.execute(
        select(
            func.coalesce(func.sum(Budget.allocated_amount), 0),
            func.count(Budget.id),
        ).where(Budget.passenger_id == passenger.id, Budget.budget_type == "INDIVIDUAL")
    ).one()
    budget_agg = db.execute(
        select(
            func.coalesce(func.sum(Budget.allocated_amount), 0),
            func.count(Budget.id),
        ).where(Budget.passenger_id == passenger.id)
    ).one()
    expense_agg = db.execute(
        select(
            func.coalesce(func.sum(Expense.amount), 0),
            func.count(Expense.id),
        ).where(Expense.passenger_id == passenger.id)
    ).one()

    indiv_count = int(indiv_row[1] or 0)
    individual_budget = float(indiv_row[0] or 0) if indiv_count > 0 else None
    total_allocated_budget = float(budget_agg[0] or 0)
    budgets_count = int(budget_agg[1] or 0)
    total_expenses = float(expense_agg[0] or 0)
    expenses_count = int(expense_agg[1] or 0)
    remaining_balance = round(total_allocated_budget - total_expenses, 2)

    out = {
        **_passenger_base_dict(passenger),
        "assigned_events_count": len(assigned_events),
        "assigned_events": assigned_events,
        "has_individual_event": has_individual_event,
        "has_group_event": has_group_event,
        "event_participation": {
            "current": current_count,
            "upcoming": upcoming_count,
            "completed": completed_count,
            "cancelled": cancelled_count,
            "total": len(assigned_events),
        },
        "financial_summary": {
            "individual_budget": individual_budget,
            "total_allocated_budget": total_allocated_budget,
            "total_expenses": total_expenses,
            "remaining_balance": remaining_balance,
            "budgets_count": budgets_count,
            "expenses_count": expenses_count,
        },
    }

    if include_full_details:
        b_rows = db.execute(
            select(Budget, Event.event_code, Event.event_name)
            .outerjoin(Event, Event.id == Budget.event_id)
            .where(Budget.passenger_id == passenger.id)
            .order_by(Budget.id.desc())
        ).all()
        e_rows = db.execute(
            select(Expense, Event.event_code, Event.event_name, Budget.budget_name)
            .outerjoin(Event, Event.id == Expense.event_id)
            .outerjoin(Budget, Budget.id == Expense.budget_id)
            .where(Expense.passenger_id == passenger.id)
            .order_by(Expense.expense_date.desc(), Expense.id.desc())
        ).all()
        out["budgets"] = [
            {
                "id": int(b.id),
                "budget_code": _format_budget_code(int(b.id)),
                "budget_name": b.budget_name,
                "budget_type": b.budget_type,
                "event_id": int(b.event_id) if b.event_id else None,
                "passenger_id": int(b.passenger_id) if b.passenger_id else None,
                "allocated_amount": float(b.allocated_amount),
                "currency": b.currency,
                "event_code": ecode,
                "event_name": ename,
                "created_at": _iso_dt(b.created_at),
                "updated_at": _iso_dt(b.updated_at),
            }
            for b, ecode, ename in b_rows
        ]
        out["expenses"] = [
            {
                "id": int(ex.id),
                "expense_code": _format_expense_code(int(ex.id)),
                "budget_id": int(ex.budget_id) if ex.budget_id else None,
                "event_id": int(ex.event_id) if ex.event_id else None,
                "passenger_id": int(ex.passenger_id) if ex.passenger_id else None,
                "category": ex.category,
                "description": ex.description,
                "amount": float(ex.amount),
                "expense_date": _iso_date(ex.expense_date),
                "event_code": ecode,
                "event_name": ename,
                "budget_name": bname,
                "created_at": _iso_dt(ex.created_at),
            }
            for ex, ecode, ename, bname in e_rows
        ]

    return out


def _serialize_event(
    db: Session, event: Event, include_financial_details: bool = False
) -> dict[str, Any]:
    passenger_rows = db.scalars(
        select(Passenger)
        .join(EventPassenger, EventPassenger.passenger_id == Passenger.id)
        .where(EventPassenger.event_id == event.id)
        .order_by(EventPassenger.id.asc())
    ).all()
    passengers_list = [_passenger_base_dict(p) for p in passenger_rows]

    budget_agg = db.execute(
        select(
            func.coalesce(func.sum(Budget.allocated_amount), 0),
            func.count(Budget.id),
        ).where(Budget.event_id == event.id)
    ).one()
    expense_agg = db.execute(
        select(
            func.coalesce(func.sum(Expense.amount), 0),
            func.count(Expense.id),
        ).where(Expense.event_id == event.id)
    ).one()

    allocated_budget = float(budget_agg[0] or 0)
    budgets_count = int(budget_agg[1] or 0)
    total_expenses = float(expense_agg[0] or 0)
    expenses_count = int(expense_agg[1] or 0)
    remaining_balance = round(allocated_budget - total_expenses, 2)
    utilization_pct = (
        round((total_expenses / allocated_budget) * 1000) / 10 if allocated_budget > 0 else 0.0
    )

    out: dict[str, Any] = {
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
        "passenger_count": int(event.passenger_count),
        "description": event.description,
        "status": event.status,
        "seed_tag": event.seed_tag,
        "created_at": _iso_dt(event.created_at),
        "updated_at": _iso_dt(event.updated_at),
        "assigned_passengers_count": len(passengers_list),
        "passengers": passengers_list,
        "financial_summary": {
            "allocated_budget": allocated_budget,
            "total_expenses": total_expenses,
            "remaining_balance": remaining_balance,
            "utilization_pct": utilization_pct,
            "budgets_count": budgets_count,
            "expenses_count": expenses_count,
        },
    }

    if include_financial_details:
        b_rows = db.scalars(
            select(Budget).where(Budget.event_id == event.id).order_by(Budget.id.desc())
        ).all()
        e_rows = db.scalars(
            select(Expense)
            .where(Expense.event_id == event.id)
            .order_by(Expense.expense_date.desc(), Expense.id.desc())
        ).all()
        out["budgets"] = [
            {
                "id": int(b.id),
                "budget_code": _format_budget_code(int(b.id)),
                "budget_name": b.budget_name,
                "budget_type": b.budget_type,
                "event_id": int(b.event_id) if b.event_id else None,
                "passenger_id": int(b.passenger_id) if b.passenger_id else None,
                "allocated_amount": float(b.allocated_amount),
                "currency": b.currency,
                "created_at": _iso_dt(b.created_at),
                "updated_at": _iso_dt(b.updated_at),
            }
            for b in b_rows
        ]
        out["expenses"] = [
            {
                "id": int(ex.id),
                "expense_code": _format_expense_code(int(ex.id)),
                "budget_id": int(ex.budget_id) if ex.budget_id else None,
                "event_id": int(ex.event_id) if ex.event_id else None,
                "passenger_id": int(ex.passenger_id) if ex.passenger_id else None,
                "category": ex.category,
                "description": ex.description,
                "amount": float(ex.amount),
                "expense_date": _iso_date(ex.expense_date),
                "created_at": _iso_dt(ex.created_at),
            }
            for ex in e_rows
        ]
        out["planner_metadata"] = _load_event_planner_metadata(db, int(event.id))
        out["quotations"] = _load_event_quotations_list(db, int(event.id))

    from app.services.proposal_service import resolve_event_payment_and_booking_map

    pm_map = (
        {int(event.id): out["planner_metadata"]}
        if include_financial_details and out.get("planner_metadata") is not None
        else None
    )
    enrichment = resolve_event_payment_and_booking_map(
        db,
        [int(event.id)],
        planner_meta_by_event=pm_map,
        include_proposals=include_financial_details,
    ).get(int(event.id), {})
    out.update(enrichment)

    return out


def _batch_serialize_passengers(db: Session, passengers: list[Passenger]) -> list[dict[str, Any]]:
    """Serialize passenger list in 4 bulk queries instead of 4*N queries."""
    if not passengers:
        return []

    pax_ids = [int(p.id) for p in passengers]

    # 1. All event assignments + total passenger count per event in one query
    event_link_count_subq = (
        select(
            EventPassenger.event_id.label("event_id"),
            func.count(EventPassenger.id).label("cnt"),
        )
        .group_by(EventPassenger.event_id)
        .subquery()
    )
    event_rows = db.execute(
        select(
            EventPassenger.passenger_id,
            Event,
            func.coalesce(event_link_count_subq.c.cnt, 0).label("assigned_passengers_count"),
        )
        .join(Event, Event.id == EventPassenger.event_id)
        .outerjoin(event_link_count_subq, event_link_count_subq.c.event_id == Event.id)
        .where(EventPassenger.passenger_id.in_(pax_ids))
        .order_by(Event.departure_date.asc(), Event.id.desc())
    ).all()

    events_by_pax: dict[int, list[tuple[Event, int]]] = {pid: [] for pid in pax_ids}
    for pax_id, evt, link_cnt in event_rows:
        events_by_pax.setdefault(int(pax_id), []).append((evt, int(link_cnt or 0)))

    # 2. Budget aggregates per passenger (broken down by budget_type) in one query
    budget_rows = db.execute(
        select(
            Budget.passenger_id,
            Budget.budget_type,
            func.coalesce(func.sum(Budget.allocated_amount), 0),
            func.count(Budget.id),
        )
        .where(Budget.passenger_id.in_(pax_ids))
        .group_by(Budget.passenger_id, Budget.budget_type)
    ).all()

    indiv_budget_by_pax: dict[int, tuple[float, int]] = {}
    total_budget_by_pax: dict[int, tuple[float, int]] = {}
    for pax_id, btype, bsum, bcnt in budget_rows:
        pid = int(pax_id)
        prev_sum, prev_cnt = total_budget_by_pax.get(pid, (0.0, 0))
        total_budget_by_pax[pid] = (prev_sum + float(bsum or 0), prev_cnt + int(bcnt or 0))
        if btype == "INDIVIDUAL":
            isum, icnt = indiv_budget_by_pax.get(pid, (0.0, 0))
            indiv_budget_by_pax[pid] = (isum + float(bsum or 0), icnt + int(bcnt or 0))

    # 3. Expense aggregates per passenger in one query
    expense_rows = db.execute(
        select(
            Expense.passenger_id,
            func.coalesce(func.sum(Expense.amount), 0),
            func.count(Expense.id),
        )
        .where(Expense.passenger_id.in_(pax_ids))
        .group_by(Expense.passenger_id)
    ).all()

    expense_by_pax: dict[int, tuple[float, int]] = {
        int(pax_id): (float(esum or 0), int(ecnt or 0))
        for pax_id, esum, ecnt in expense_rows
    }

    today_iso = datetime.utcnow().date().isoformat()
    results: list[dict[str, Any]] = []
    for passenger in passengers:
        pid = int(passenger.id)
        current_count = 0
        upcoming_count = 0
        completed_count = 0
        cancelled_count = 0
        has_individual_event = False
        has_group_event = False

        assigned_events: list[dict[str, Any]] = []
        for evt, link_cnt in events_by_pax.get(pid, []):
            try:
                st = normalize_event_status(evt.status, "Planned")
            except ValueError:
                st = evt.status or "Planned"
            dep_iso = _iso_date(evt.departure_date) or ""
            if evt.travel_type == "INDIVIDUAL":
                has_individual_event = True
            if evt.travel_type == "GROUP":
                has_group_event = True

            if st == "Cancelled":
                cancelled_count += 1
            elif st == "Completed":
                completed_count += 1
            elif st == "Ongoing":
                current_count += 1
            elif not dep_iso or dep_iso >= today_iso or st in ("Planned", "Confirmed"):
                upcoming_count += 1

            assigned_events.append(
                {
                    "id": int(evt.id),
                    "event_code": evt.event_code,
                    "event_name": evt.event_name,
                    "event_type": evt.event_type,
                    "travel_type": evt.travel_type,
                    "organizer_name": evt.organizer_name,
                    "source_city": evt.source_city,
                    "destination_city": evt.destination_city,
                    "departure_date": dep_iso,
                    "return_date": _iso_date(evt.return_date),
                    "passenger_count": int(evt.passenger_count),
                    "description": evt.description,
                    "status": st,
                    "seed_tag": evt.seed_tag,
                    "created_at": _iso_dt(evt.created_at),
                    "updated_at": _iso_dt(evt.updated_at),
                    "assigned_passengers_count": link_cnt,
                }
            )

        indiv_sum, indiv_count = indiv_budget_by_pax.get(pid, (0.0, 0))
        individual_budget = indiv_sum if indiv_count > 0 else None
        total_allocated_budget, budgets_count = total_budget_by_pax.get(pid, (0.0, 0))
        total_expenses, expenses_count = expense_by_pax.get(pid, (0.0, 0))
        remaining_balance = round(total_allocated_budget - total_expenses, 2)

        results.append(
            {
                **_passenger_base_dict(passenger),
                "assigned_events_count": len(assigned_events),
                "assigned_events": assigned_events,
                "has_individual_event": has_individual_event,
                "has_group_event": has_group_event,
                "event_participation": {
                    "current": current_count,
                    "upcoming": upcoming_count,
                    "completed": completed_count,
                    "cancelled": cancelled_count,
                    "total": len(assigned_events),
                },
                "financial_summary": {
                    "individual_budget": individual_budget,
                    "total_allocated_budget": total_allocated_budget,
                    "total_expenses": total_expenses,
                    "remaining_balance": remaining_balance,
                    "budgets_count": budgets_count,
                    "expenses_count": expenses_count,
                },
            }
        )

    return results


def _batch_serialize_events(db: Session, events: list[Event]) -> list[dict[str, Any]]:
    """Serialize event list in 4 bulk queries instead of 3*N queries."""
    if not events:
        return []

    event_ids = [int(e.id) for e in events]

    # 1. All assigned passengers per event in one query
    pax_rows = db.execute(
        select(EventPassenger.event_id, Passenger)
        .join(Passenger, Passenger.id == EventPassenger.passenger_id)
        .where(EventPassenger.event_id.in_(event_ids))
        .order_by(EventPassenger.id.asc())
    ).all()

    passengers_by_event: dict[int, list[dict[str, Any]]] = {eid: [] for eid in event_ids}
    for eid, pax in pax_rows:
        passengers_by_event.setdefault(int(eid), []).append(_passenger_base_dict(pax))

    # 2. Budget aggregates per event in one query
    budget_rows = db.execute(
        select(
            Budget.event_id,
            func.coalesce(func.sum(Budget.allocated_amount), 0),
            func.count(Budget.id),
        )
        .where(Budget.event_id.in_(event_ids))
        .group_by(Budget.event_id)
    ).all()
    budget_by_event: dict[int, tuple[float, int]] = {
        int(eid): (float(bsum or 0), int(bcnt or 0)) for eid, bsum, bcnt in budget_rows
    }

    # 3. Expense aggregates per event in one query
    expense_rows = db.execute(
        select(
            Expense.event_id,
            func.coalesce(func.sum(Expense.amount), 0),
            func.count(Expense.id),
        )
        .where(Expense.event_id.in_(event_ids))
        .group_by(Expense.event_id)
    ).all()
    expense_by_event: dict[int, tuple[float, int]] = {
        int(eid): (float(esum or 0), int(ecnt or 0)) for eid, esum, ecnt in expense_rows
    }

    from app.services.proposal_service import resolve_event_payment_and_booking_map

    enrichment_map = resolve_event_payment_and_booking_map(db, event_ids, include_proposals=False)

    results: list[dict[str, Any]] = []
    for event in events:
        eid = int(event.id)
        passengers_list = passengers_by_event.get(eid, [])
        allocated_budget, budgets_count = budget_by_event.get(eid, (0.0, 0))
        total_expenses, expenses_count = expense_by_event.get(eid, (0.0, 0))
        remaining_balance = round(allocated_budget - total_expenses, 2)
        utilization_pct = (
            round((total_expenses / allocated_budget) * 1000) / 10 if allocated_budget > 0 else 0.0
        )
        enrichment = enrichment_map.get(eid, {})
        results.append(
            {
                "id": eid,
                "event_code": event.event_code,
                "event_name": event.event_name,
                "event_type": event.event_type,
                "travel_type": event.travel_type,
                "organizer_name": event.organizer_name,
                "source_city": event.source_city,
                "destination_city": event.destination_city,
                "departure_date": _iso_date(event.departure_date),
                "return_date": _iso_date(event.return_date),
                "passenger_count": int(event.passenger_count),
                "description": event.description,
                "status": event.status,
                "seed_tag": event.seed_tag,
                "created_at": _iso_dt(event.created_at),
                "updated_at": _iso_dt(event.updated_at),
                "assigned_passengers_count": len(passengers_list),
                "passengers": passengers_list,
                "financial_summary": {
                    "allocated_budget": allocated_budget,
                    "total_expenses": total_expenses,
                    "remaining_balance": remaining_balance,
                    "utilization_pct": utilization_pct,
                    "budgets_count": budgets_count,
                    "expenses_count": expenses_count,
                },
                **enrichment,
            }
        )

    return results


def get_dashboard_summary_records(db: Session) -> dict[str, Any]:
    """Lightweight 4-query fetch for /api/dashboard/summary with zero N+1 loops."""
    link_cnt_subq = (
        select(
            EventPassenger.event_id.label("event_id"),
            func.count(EventPassenger.id).label("assigned_cnt"),
        )
        .group_by(EventPassenger.event_id)
        .subquery()
    )
    event_rows = db.execute(
        select(
            Event.id,
            Event.event_code,
            Event.event_name,
            Event.event_type,
            Event.travel_type,
            Event.source_city,
            Event.destination_city,
            Event.departure_date,
            Event.return_date,
            Event.passenger_count,
            Event.status,
            Event.created_at,
            func.coalesce(link_cnt_subq.c.assigned_cnt, 0).label("assigned_passengers_count"),
        )
        .outerjoin(link_cnt_subq, link_cnt_subq.c.event_id == Event.id)
        .order_by(Event.departure_date.asc(), Event.id.desc())
    ).all()

    events = [
        {
            "id": int(r.id),
            "event_code": r.event_code,
            "event_name": r.event_name,
            "event_type": r.event_type,
            "travel_type": r.travel_type,
            "source_city": r.source_city,
            "destination_city": r.destination_city,
            "departure_date": _iso_date(r.departure_date),
            "return_date": _iso_date(r.return_date),
            "passenger_count": int(r.passenger_count),
            "assigned_passengers_count": int(r.assigned_passengers_count or 0),
            "status": r.status,
            "created_at": _iso_dt(r.created_at),
        }
        for r in event_rows
    ]

    pax_rows = db.execute(
        select(
            Passenger.id,
            Passenger.passenger_code,
            Passenger.full_name,
            Passenger.email,
            Passenger.preferred_airline,
            Passenger.preferred_class,
            Passenger.created_at,
        ).order_by(Passenger.created_at.desc(), Passenger.id.desc())
    ).all()

    passengers = [
        {
            "id": int(r.id),
            "passenger_code": r.passenger_code,
            "full_name": r.full_name,
            "email": r.email,
            "preferred_airline": r.preferred_airline,
            "preferred_class": r.preferred_class,
            "created_at": _iso_dt(r.created_at),
        }
        for r in pax_rows
    ]

    budget_rows = db.execute(
        select(
            Budget.id,
            Budget.budget_name,
            Budget.budget_type,
            Budget.event_id,
            Budget.passenger_id,
            Budget.allocated_amount,
            Budget.currency,
            Budget.created_at,
        ).order_by(Budget.created_at.desc(), Budget.id.desc())
    ).all()

    budgets = [
        {
            "id": int(r.id),
            "budget_name": r.budget_name,
            "budget_type": r.budget_type,
            "event_id": int(r.event_id) if r.event_id else None,
            "passenger_id": int(r.passenger_id) if r.passenger_id else None,
            "allocated_amount": float(r.allocated_amount),
            "currency": r.currency or "INR",
            "created_at": _iso_dt(r.created_at),
        }
        for r in budget_rows
    ]

    expense_rows = db.execute(
        select(
            Expense.id,
            Expense.budget_id,
            Expense.event_id,
            Expense.passenger_id,
            Expense.category,
            Expense.description,
            Expense.amount,
            Expense.expense_date,
            Expense.created_at,
        ).order_by(Expense.expense_date.desc(), Expense.id.desc())
    ).all()

    expenses = [
        {
            "id": int(r.id),
            "budget_id": int(r.budget_id) if r.budget_id else None,
            "event_id": int(r.event_id) if r.event_id else None,
            "passenger_id": int(r.passenger_id) if r.passenger_id else None,
            "category": str(r.category or "Other"),
            "description": str(r.description or ""),
            "amount": float(r.amount),
            "expense_date": _iso_date(r.expense_date),
            "created_at": _iso_dt(r.created_at),
        }
        for r in expense_rows
    ]

    return {
        "events": events,
        "passengers": passengers,
        "budgets": budgets,
        "expenses": expenses,
    }


def _event_meta_key(event_id: int) -> str:
    return f"event_plan_meta_{int(event_id)}"


def _event_quotations_key(event_id: int) -> str:
    return f"event_quotations_{int(event_id)}"


def _load_event_planner_metadata(db: Session, event_id: int) -> dict[str, Any] | None:
    row = db.get(AppSetting, _event_meta_key(event_id))
    if row is None or not row.settings_json:
        return None
    try:
        parsed = json.loads(row.settings_json)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None


def _save_event_planner_metadata_in_tx(
    db: Session, event_id: int, metadata: dict[str, Any]
) -> None:
    key = _event_meta_key(event_id)
    serialized = json.dumps(metadata, default=str)
    existing = db.get(AppSetting, key)
    if existing is None:
        db.add(AppSetting(setting_key=key, settings_json=serialized))
    else:
        existing.settings_json = serialized


def _load_event_quotations_list(db: Session, event_id: int) -> list[dict[str, Any]]:
    row = db.get(AppSetting, _event_quotations_key(event_id))
    if row is None or not row.settings_json:
        return []
    try:
        parsed = json.loads(row.settings_json)
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _save_event_quotations_list_in_tx(
    db: Session, event_id: int, quotations: list[dict[str, Any]]
) -> None:
    key = _event_quotations_key(event_id)
    serialized = json.dumps(quotations, default=str)
    existing = db.get(AppSetting, key)
    if existing is None:
        db.add(AppSetting(setting_key=key, settings_json=serialized))
    else:
        existing.settings_json = serialized


def _build_immutable_quotation_snapshot(
    *,
    event_serialized: dict[str, Any],
    planner_metadata: dict[str, Any] | None,
    version_num: int,
    notes: str | None = None,
) -> dict[str, Any]:
    now_dt = datetime.utcnow()
    date_compact = now_dt.strftime("%Y%m%d")
    event_code = event_serialized.get("event_code") or f"EVT{int(event_serialized['id']):04d}"
    quotation_ref = f"QTN-{date_compact}-{event_code}-V{version_num}"

    meta = planner_metadata or event_serialized.get("planner_metadata") or {}
    fare_meta = meta.get("fare_summary") if isinstance(meta.get("fare_summary"), dict) else {}
    budget_meta = (
        meta.get("budget_overview") if isinstance(meta.get("budget_overview"), dict) else {}
    )
    pred_meta = (
        meta.get("prediction_context")
        if isinstance(meta.get("prediction_context"), dict)
        else None
    )

    # Sanitize passenger details so private contact fields (email, phone, DOB) are never exposed in quotations
    raw_passengers = event_serialized.get("passengers") or []
    sanitized_passengers = [
        {
            "passenger_code": p.get("passenger_code") or f"P{int(p['id']):04d}",
            "full_name": p.get("full_name") or "Traveller",
            "preferred_airline": p.get("preferred_airline") or "No Preference",
            "preferred_class": p.get("preferred_class") or "Any Class",
        }
        for p in raw_passengers
    ]

    passenger_count = max(
        int(event_serialized.get("passenger_count") or 1),
        len(sanitized_passengers),
        1,
    )

    fare_source_type = str(fare_meta.get("fareSourceType") or "NONE")
    base_fare_per_pax = float(fare_meta.get("activeFarePerPassenger") or 0.0)
    estimated_group_fare = float(
        fare_meta.get("estimatedTotalGroupFare") or round(base_fare_per_pax * passenger_count, 2)
    )
    applied_discount_total = float(fare_meta.get("appliedDiscountTotal") or 0.0)
    final_estimated_airfare = float(
        fare_meta.get("finalEstimatedTotal")
        if fare_meta.get("finalEstimatedTotal") is not None
        else max(0.0, round(estimated_group_fare - applied_discount_total, 2))
    )
    avg_fare_per_pax = (
        round(final_estimated_airfare / passenger_count, 2) if passenger_count > 0 else 0.0
    )

    fin_summary = event_serialized.get("financial_summary") or {}
    total_allocated_budget = float(
        budget_meta.get("totalEventBudget")
        if budget_meta.get("totalEventBudget") is not None
        else fin_summary.get("allocated_budget") or 0.0
    )
    allocations = (
        budget_meta.get("allocations") if isinstance(budget_meta.get("allocations"), dict) else {}
    )
    airfare_alloc = float(allocations.get("airfare", final_estimated_airfare) or 0.0)
    accommodation_alloc = float(allocations.get("accommodation") or 0.0)
    food_alloc = float(allocations.get("food") or 0.0)
    transport_alloc = float(allocations.get("local_transport") or 0.0)
    visa_alloc = float(allocations.get("visa_documentation") or 0.0)
    insurance_alloc = float(allocations.get("travel_insurance") or 0.0)
    other_alloc = float(allocations.get("other_expenses") or 0.0)

    other_planned_total = round(
        accommodation_alloc
        + food_alloc
        + transport_alloc
        + visa_alloc
        + insurance_alloc
        + other_alloc,
        2,
    )
    total_planned_expenditure = float(
        budget_meta.get("totalPlannedExpenditure")
        if budget_meta.get("totalPlannedExpenditure") is not None
        else round(airfare_alloc + other_planned_total, 2)
    )
    remaining_budget = round(total_allocated_budget - total_planned_expenditure, 2)
    utilization_pct = (
        round((total_planned_expenditure / total_allocated_budget) * 100, 2)
        if total_allocated_budget > 0
        else 0.0
    )

    if fare_source_type == "CATBOOST_PREDICTED" or pred_meta:
        disclaimer_text = (
            "AI airfare predictions are estimates generated by the SKYBUDGET CatBoost model "
            "and are not live airline ticket prices, confirmed fares, reservations, or bookings. "
            "Actual prices may differ at the time of booking."
        )
    elif fare_source_type == "USER_ENTERED":
        disclaimer_text = (
            "Airfare amounts in this quotation were manually entered as user-provided planning estimates "
            "and are not live airline ticket prices, confirmed fares, reservations, or bookings. "
            "Actual prices may differ at the time of booking."
        )
    else:
        disclaimer_text = (
            "All figures in this document represent internal SKYBUDGET event planning allocations "
            "and are not live airline ticket prices, confirmed fares, reservations, or bookings."
        )

    return {
        "quotation_ref": quotation_ref,
        "version": version_num,
        "status": "ISSUED",
        "event_id": int(event_serialized["id"]),
        "event_code": event_code,
        "generated_at": now_dt.isoformat() + "Z",
        "notes": notes or None,
        "snapshot": {
            "header": {
                "brand": "SKYBUDGET",
                "title": "TRAVEL EVENT QUOTATION",
                "quotation_ref": quotation_ref,
                "version": version_num,
                "generated_at": now_dt.isoformat() + "Z",
                "event_code": event_code,
                "currency": "INR",
            },
            "event_details": {
                "event_code": event_code,
                "event_name": event_serialized.get("event_name") or "",
                "event_type": event_serialized.get("event_type") or "Individual",
                "travel_type": event_serialized.get("travel_type") or "INDIVIDUAL",
                "organizer_name": event_serialized.get("organizer_name") or "Not specified",
                "source_city": event_serialized.get("source_city") or "",
                "destination_city": event_serialized.get("destination_city") or "",
                "route": f"{event_serialized.get('source_city', '')} → {event_serialized.get('destination_city', '')}",
                "departure_date": event_serialized.get("departure_date") or "",
                "return_date": event_serialized.get("return_date") or None,
                "status": event_serialized.get("status") or "Planned",
                "airline": meta.get("airline") or (pred_meta.get("airline") if pred_meta else "Not specified"),
                "travel_class": meta.get("travel_class") or (pred_meta.get("class") if pred_meta else "Economy"),
            },
            "passenger_details": {
                "passenger_count": passenger_count,
                "assigned_count": len(sanitized_passengers),
                "passengers": sanitized_passengers,
            },
            "fare_breakdown": {
                "fare_source_type": fare_source_type,
                "fare_source_label": (
                    "CatBoost Predicted Airfare (AI Estimate — Not a Live Ticket Price)"
                    if fare_source_type == "CATBOOST_PREDICTED"
                    else "User-Entered Manual Airfare (User-Provided Estimate)"
                    if fare_source_type == "USER_ENTERED"
                    else "Not Configured"
                ),
                "original_catboost_fare": fare_meta.get("originalCatBoostFare"),
                "base_fare_per_passenger": base_fare_per_pax,
                "passenger_count": passenger_count,
                "estimated_group_airfare": estimated_group_fare,
                "discount_type": (
                    fare_meta.get("discountConfiguration", {}).get("discountType", "NONE")
                    if isinstance(fare_meta.get("discountConfiguration"), dict)
                    else "NONE"
                ),
                "discount_scope": (
                    fare_meta.get("discountConfiguration", {}).get("discountScope", "PER_PASSENGER")
                    if isinstance(fare_meta.get("discountConfiguration"), dict)
                    else "PER_PASSENGER"
                ),
                "discount_label": (
                    fare_meta.get("discountConfiguration", {}).get("userLabel", "")
                    if isinstance(fare_meta.get("discountConfiguration"), dict)
                    else ""
                ),
                "user_provided_discount_total": applied_discount_total,
                "total_estimated_airfare": final_estimated_airfare,
                "average_fare_per_passenger": avg_fare_per_pax,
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
                "other_planned_allocations_total": other_planned_total,
                "total_planned_expenditure": total_planned_expenditure,
                "remaining_budget": remaining_budget,
                "utilization_pct": utilization_pct,
                "cost_per_passenger": (
                    round(total_planned_expenditure / passenger_count, 2)
                    if passenger_count > 0
                    else 0.0
                ),
            },
            "prediction_info": pred_meta,
            "disclaimer": disclaimer_text,
        },
    }


def _format_budget_row(
    b: Budget,
    *,
    event_code: str | None,
    event_name: str | None,
    event_travel_type: str | None,
    event_status: str | None,
    source_city: str | None,
    destination_city: str | None,
    departure_date: date | None,
    passenger_code: str | None,
    passenger_name: str | None,
    passenger_email: str | None,
    actual_expenses: Any,
    expenses_count: Any,
) -> dict[str, Any]:
    fin = compute_budget_financials(b.allocated_amount, actual_expenses, expenses_count)
    return {
        "id": int(b.id),
        "budget_code": _format_budget_code(int(b.id)),
        "budget_name": b.budget_name,
        "budget_type": b.budget_type,
        "event_id": int(b.event_id) if b.event_id else None,
        "passenger_id": int(b.passenger_id) if b.passenger_id else None,
        "currency": b.currency or "INR",
        "seed_tag": b.seed_tag,
        "created_at": _iso_dt(b.created_at),
        "updated_at": _iso_dt(b.updated_at),
        "event_code": event_code,
        "event_name": event_name,
        "event_travel_type": event_travel_type,
        "event_status": event_status,
        "source_city": source_city,
        "destination_city": destination_city,
        "departure_date": _iso_date(departure_date),
        "passenger_code": passenger_code,
        "passenger_name": passenger_name,
        "passenger_email": passenger_email,
        **fin,
    }


def fetch_serialized_budget_by_id(
    db: Session, budget_id: int, include_expenses: bool = False
) -> dict[str, Any] | None:
    exp_subq = (
        select(
            Expense.budget_id.label("budget_id"),
            func.coalesce(func.sum(Expense.amount), 0).label("actual_expenses"),
            func.count(Expense.id).label("expenses_count"),
        )
        .where(Expense.budget_id.isnot(None))
        .group_by(Expense.budget_id)
        .subquery()
    )
    row = db.execute(
        select(
            Budget,
            Event.event_code,
            Event.event_name,
            Event.travel_type.label("event_travel_type"),
            Event.status.label("event_status"),
            Event.source_city,
            Event.destination_city,
            Event.departure_date,
            Passenger.passenger_code,
            Passenger.full_name.label("passenger_name"),
            Passenger.email.label("passenger_email"),
            func.coalesce(exp_subq.c.actual_expenses, 0).label("actual_expenses"),
            func.coalesce(exp_subq.c.expenses_count, 0).label("expenses_count"),
        )
        .outerjoin(Event, Event.id == Budget.event_id)
        .outerjoin(Passenger, Passenger.id == Budget.passenger_id)
        .outerjoin(exp_subq, exp_subq.c.budget_id == Budget.id)
        .where(Budget.id == budget_id)
    ).first()
    if row is None:
        return None

    summary = _format_budget_row(
        row[0],
        event_code=row.event_code,
        event_name=row.event_name,
        event_travel_type=row.event_travel_type,
        event_status=row.event_status,
        source_city=row.source_city,
        destination_city=row.destination_city,
        departure_date=row.departure_date,
        passenger_code=row.passenger_code,
        passenger_name=row.passenger_name,
        passenger_email=row.passenger_email,
        actual_expenses=row.actual_expenses,
        expenses_count=row.expenses_count,
    )
    if not include_expenses:
        return summary

    expense_rows = db.execute(
        select(
            Expense,
            Event.event_code,
            Event.event_name,
            Passenger.passenger_code,
            Passenger.full_name.label("passenger_name"),
        )
        .outerjoin(Event, Event.id == Expense.event_id)
        .outerjoin(Passenger, Passenger.id == Expense.passenger_id)
        .where(Expense.budget_id == budget_id)
        .order_by(Expense.expense_date.desc(), Expense.id.desc())
    ).all()

    expenses = [
        {
            "id": int(ex.id),
            "expense_code": _format_expense_code(int(ex.id)),
            "budget_id": int(ex.budget_id) if ex.budget_id else None,
            "event_id": int(ex.event_id) if ex.event_id else None,
            "passenger_id": int(ex.passenger_id) if ex.passenger_id else None,
            "category": ex.category or "Other",
            "description": ex.description,
            "amount": float(ex.amount),
            "expense_date": _iso_date(ex.expense_date),
            "event_code": ecode,
            "event_name": ename,
            "passenger_code": pcode,
            "passenger_name": pname,
            "created_at": _iso_dt(ex.created_at),
        }
        for ex, ecode, ename, pcode, pname in expense_rows
    ]

    cat_totals: dict[str, float] = {}
    for item in expenses:
        cat = item["category"]
        cat_totals[cat] = cat_totals.get(cat, 0.0) + item["amount"]

    category_breakdown = sorted(
        [{"category": k, "total": round(v, 2)} for k, v in cat_totals.items()],
        key=lambda x: x["total"],
        reverse=True,
    )

    return {
        **summary,
        "expenses": expenses,
        "category_breakdown": category_breakdown,
    }


def _format_expense_row(
    ex: Expense,
    *,
    budget_name: str | None,
    budget_type: str | None,
    budget_allocated_amount: Any,
    event_code: str | None,
    event_name: str | None,
    passenger_code: str | None,
    passenger_name: str | None,
) -> dict[str, Any]:
    return {
        "id": int(ex.id),
        "expense_code": _format_expense_code(int(ex.id)),
        "budget_id": int(ex.budget_id) if ex.budget_id else None,
        "event_id": int(ex.event_id) if ex.event_id else None,
        "passenger_id": int(ex.passenger_id) if ex.passenger_id else None,
        "category": str(ex.category or "Other"),
        "description": str(ex.description or ""),
        "amount": float(ex.amount),
        "expense_date": _iso_date(ex.expense_date),
        "seed_tag": ex.seed_tag,
        "created_at": _iso_dt(ex.created_at),
        "budget_name": budget_name,
        "budget_type": budget_type,
        "budget_allocated_amount": (
            float(budget_allocated_amount) if budget_allocated_amount is not None else None
        ),
        "event_code": event_code,
        "event_name": event_name,
        "passenger_code": passenger_code,
        "passenger_name": passenger_name,
    }


def fetch_serialized_expense_by_id(db: Session, expense_id: int) -> dict[str, Any] | None:
    row = db.execute(
        select(
            Expense,
            Budget.budget_name,
            Budget.budget_type,
            Budget.allocated_amount.label("budget_allocated_amount"),
            Event.event_code,
            Event.event_name,
            Passenger.passenger_code,
            Passenger.full_name.label("passenger_name"),
        )
        .outerjoin(Budget, Budget.id == Expense.budget_id)
        .outerjoin(Event, Event.id == Expense.event_id)
        .outerjoin(Passenger, Passenger.id == Expense.passenger_id)
        .where(Expense.id == expense_id)
    ).first()
    if row is None:
        return None
    formatted = _format_expense_row(
        row[0],
        budget_name=row.budget_name,
        budget_type=row.budget_type,
        budget_allocated_amount=row.budget_allocated_amount,
        event_code=row.event_code,
        event_name=row.event_name,
        passenger_code=row.passenger_code,
        passenger_name=row.passenger_name,
    )
    budget_summary = (
        fetch_serialized_budget_by_id(db, formatted["budget_id"], False)
        if formatted["budget_id"]
        else None
    )
    return {
        **formatted,
        "budget_summary": budget_summary,
    }


def _fetch_affected_budgets(db: Session, budget_ids: list[int | None]) -> list[dict[str, Any]]:
    unique_ids = list(dict.fromkeys([bid for bid in budget_ids if bid is not None and bid > 0]))
    if not unique_ids:
        return []
    out: list[dict[str, Any]] = []
    for bid in unique_ids:
        item = fetch_serialized_budget_by_id(db, bid, False)
        if item is not None:
            out.append(item)
    return out


def _parse_optional_filter_id(raw: str | None, field: str) -> tuple[bool, int | None]:
    if raw is None or not str(raw).strip():
        return False, None
    cleaned = str(raw).strip()
    if cleaned == "NONE":
        return True, None
    try:
        num = int(cleaned)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"{field} must be a positive integer.") from exc
    if num <= 0:
        raise HTTPException(status_code=422, detail=f"{field} must be a positive integer.")
    return False, num


# ---------------------------------------------------------------------------
# Passengers CRUD
# ---------------------------------------------------------------------------


def list_passengers(
    db: Session,
    *,
    search: str | None = None,
    preferred_airline: str | None = None,
    preferred_class: str | None = None,
    participation: str | None = None,
    sort_by: str | None = None,
    sort_dir: str | None = None,
) -> list[dict[str, Any]]:
    assigned_cnt_col = (
        select(func.count(EventPassenger.id))
        .where(EventPassenger.passenger_id == Passenger.id)
        .correlate(Passenger)
        .scalar_subquery()
        .label("assigned_events_count")
    )

    stmt = select(Passenger, assigned_cnt_col)

    if search and search.strip():
        pattern = f"%{search.strip()[:120]}%"
        stmt = stmt.where(
            or_(
                Passenger.full_name.like(pattern),
                Passenger.passenger_code.like(pattern),
                Passenger.email.like(pattern),
                Passenger.phone.like(pattern),
            )
        )

    if preferred_airline and preferred_airline.strip():
        pa = preferred_airline.strip()[:80]
        if pa == "NONE":
            stmt = stmt.where(or_(Passenger.preferred_airline.is_(None), Passenger.preferred_airline == ""))
        else:
            stmt = stmt.where(Passenger.preferred_airline == pa)

    if preferred_class and preferred_class.strip():
        pc = preferred_class.strip()[:40]
        if pc == "NONE":
            stmt = stmt.where(or_(Passenger.preferred_class.is_(None), Passenger.preferred_class == ""))
        else:
            stmt = stmt.where(Passenger.preferred_class == pc)

    if participation and participation.strip():
        part = participation.strip()
        if part == "assigned":
            stmt = stmt.where(exists(select(1).where(EventPassenger.passenger_id == Passenger.id)))
        elif part == "unassigned":
            stmt = stmt.where(~exists(select(1).where(EventPassenger.passenger_id == Passenger.id)))
        elif part == "individual":
            stmt = stmt.where(
                exists(
                    select(1)
                    .select_from(EventPassenger)
                    .join(Event, Event.id == EventPassenger.event_id)
                    .where(
                        EventPassenger.passenger_id == Passenger.id,
                        Event.travel_type == "INDIVIDUAL",
                    )
                )
            )
        elif part == "group":
            stmt = stmt.where(
                exists(
                    select(1)
                    .select_from(EventPassenger)
                    .join(Event, Event.id == EventPassenger.event_id)
                    .where(
                        EventPassenger.passenger_id == Passenger.id,
                        Event.travel_type == "GROUP",
                    )
                )
            )
        else:
            raise HTTPException(
                status_code=422,
                detail="Invalid participation filter. Allowed values: assigned, unassigned, individual, group.",
            )

    sort_map: dict[str, Any] = {
        "created_at": Passenger.created_at,
        "passenger_code": Passenger.passenger_code,
        "full_name": Passenger.full_name,
        "preferred_airline": Passenger.preferred_airline,
        "preferred_class": Passenger.preferred_class,
        "assigned_events_count": assigned_cnt_col,
    }
    sort_col = sort_map.get(sort_by or "created_at", Passenger.created_at)
    order_fn = asc if (sort_dir and sort_dir.upper() == "ASC") else desc
    stmt = stmt.order_by(order_fn(sort_col), Passenger.id.desc())

    rows = db.execute(stmt).all()
    return _batch_serialize_passengers(db, [row[0] for row in rows])


def get_passenger_by_id(db: Session, passenger_id: int) -> dict[str, Any]:
    row = db.get(Passenger, passenger_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Passenger not found.")
    return _serialize_passenger(db, row, include_full_details=True)


def create_passenger(db: Session, payload: PassengerCreate) -> dict[str, Any]:
    try:
        passenger = _create_passenger_in_tx(db, payload)
        db.commit()
        db.refresh(passenger)
        return _serialize_passenger(db, passenger, include_full_details=True)
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate passenger conflict.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to create passenger record.") from exc


def update_passenger(db: Session, passenger_id: int, payload: PassengerUpdate) -> dict[str, Any]:
    row = db.get(Passenger, passenger_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Passenger not found.")

    update_data = payload.model_dump(exclude_unset=True)
    next_name = update_data.get("full_name", row.full_name)
    next_email = update_data.get("email", row.email)
    next_phone = update_data.get("phone", row.phone)
    _check_passenger_duplicates(
        db,
        full_name=next_name,
        email=next_email,
        phone=next_phone,
        exclude_id=passenger_id,
    )

    for field, value in update_data.items():
        setattr(row, field, value)

    try:
        db.commit()
        db.refresh(row)
        return _serialize_passenger(db, row, include_full_details=True)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to update passenger record.") from exc


def delete_passenger(db: Session, passenger_id: int) -> JSONResponse | dict[str, Any]:
    row = db.get(Passenger, passenger_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Passenger not found.")

    events_count = int(
        db.scalar(
            select(func.count()).select_from(EventPassenger).where(EventPassenger.passenger_id == passenger_id)
        )
        or 0
    )
    budgets_count = int(
        db.scalar(select(func.count()).select_from(Budget).where(Budget.passenger_id == passenger_id))
        or 0
    )
    expenses_count = int(
        db.scalar(select(func.count()).select_from(Expense).where(Expense.passenger_id == passenger_id))
        or 0
    )

    if events_count > 0 or budgets_count > 0 or expenses_count > 0:
        parts: list[str] = []
        if events_count > 0:
            parts.append(f"{events_count} event assignment(s)")
        if budgets_count > 0:
            parts.append(f"{budgets_count} linked budget(s)")
        if expenses_count > 0:
            parts.append(f"{expenses_count} linked expense(s)")
        reason = (
            f"Cannot delete passenger {row.passenger_code} ({row.full_name}) because dependent "
            f"records exist ({', '.join(parts)}). Remove event assignments and unlink or resolve "
            "associated financial records first."
        )
        return JSONResponse(
            status_code=409,
            content={
                "error": reason,
                "detail": reason,
                "dependencies": {
                    "events": events_count,
                    "budgets": budgets_count,
                    "expenses": expenses_count,
                },
            },
        )

    try:
        db.delete(row)
        db.commit()
        return {"deleted": True, "id": passenger_id}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete passenger record.") from exc


# ---------------------------------------------------------------------------
# Events & Event-Passenger Workflows
# ---------------------------------------------------------------------------


def list_events(
    db: Session,
    *,
    search: str | None = None,
    event_type: str | None = None,
    travel_type: str | None = None,
    status: str | None = None,
    departure_date: date | None = None,
    sort_by: str | None = None,
    sort_dir: str | None = None,
) -> list[dict[str, Any]]:
    stmt = select(Event)

    if search and search.strip():
        pattern = f"%{search.strip()[:120]}%"
        stmt = stmt.where(or_(Event.event_name.like(pattern), Event.event_code.like(pattern)))

    if event_type and event_type.strip():
        stmt = stmt.where(Event.event_type == event_type.strip()[:60])

    if travel_type and travel_type.strip():
        tt = travel_type.strip()
        if tt not in ("INDIVIDUAL", "GROUP"):
            raise HTTPException(status_code=422, detail="travel_type filter must be INDIVIDUAL or GROUP.")
        stmt = stmt.where(Event.travel_type == tt)

    if status and status.strip():
        try:
            canonical_status = normalize_event_status(status)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        stmt = stmt.where(Event.status == canonical_status)

    if departure_date is not None:
        stmt = stmt.where(Event.departure_date == departure_date)

    sort_map: dict[str, Any] = {
        "departure_date": Event.departure_date,
        "event_name": Event.event_name,
        "event_code": Event.event_code,
        "passenger_count": Event.passenger_count,
        "status": Event.status,
        "created_at": Event.created_at,
    }
    sort_col = sort_map.get(sort_by or "departure_date", Event.departure_date)
    order_fn = desc if (sort_dir and sort_dir.upper() == "DESC") else asc
    stmt = stmt.order_by(order_fn(sort_col), Event.id.desc())

    rows = db.scalars(stmt).all()
    return _batch_serialize_events(db, rows)


def get_event_by_id(db: Session, event_id: int) -> dict[str, Any]:
    row = db.get(Event, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Event not found.")
    return _serialize_event(db, row, include_financial_details=True)


def create_event(db: Session, payload: EventCreate) -> dict[str, Any]:
    if payload.planner_metadata is not None:
        if not isinstance(payload.planner_metadata, dict):
            raise HTTPException(status_code=422, detail="Invalid Event Planner metadata.")

        # Issue 9: Event Planner must include a valid positive overall event budget
        if payload.event_budget is None or payload.event_budget.allocated_amount <= 0:
            raise HTTPException(
                status_code=422,
                detail="A valid positive Event Budget is required to finalize an event plan.",
            )

        # Issues 6-8 + Test 10: Validate CatBoost prediction integrity against event & flight details
        pred_ctx = payload.planner_metadata.get("prediction_context")
        if not isinstance(pred_ctx, dict):
            raise HTTPException(
                status_code=422,
                detail="A verified CatBoost airfare prediction is required to finalize this event plan.",
            )

        claimed_pred_id = pred_ctx.get("prediction_id") or pred_ctx.get("id")
        meta_flight_dur = payload.planner_metadata.get("flight_duration")
        if meta_flight_dur is None:
            meta_flight_dur = pred_ctx.get("duration")

        fare_summary = payload.planner_metadata.get("fare_summary")
        claimed_price = pred_ctx.get("predicted_price")
        if isinstance(fare_summary, dict) and fare_summary.get("originalCatBoostFare") is not None:
            if abs(float(fare_summary["originalCatBoostFare"]) - float(claimed_price or 0)) > 0.05:
                raise HTTPException(
                    status_code=422,
                    detail="Event fare summary prediction differs from prediction context.",
                )

        verified_record = verify_prediction_integrity(
            prediction_id=str(claimed_pred_id) if claimed_pred_id else None,
            source_city=payload.source_city,
            destination_city=payload.destination_city,
            departure_date=payload.departure_date.isoformat()[:10],
            airline=payload.planner_metadata.get("airline") or pred_ctx.get("airline"),
            flight_number=payload.planner_metadata.get("flight_number") or pred_ctx.get("flight"),
            travel_class=payload.planner_metadata.get("travel_class") or pred_ctx.get("class"),
            departure_time=payload.planner_metadata.get("departure_time") or pred_ctx.get("departure_time"),
            arrival_time=payload.planner_metadata.get("arrival_time") or pred_ctx.get("arrival_time"),
            stops=payload.planner_metadata.get("stops") or pred_ctx.get("stops"),
            duration_hours=float(meta_flight_dur) if meta_flight_dur is not None else None,
            claimed_price=float(claimed_price) if claimed_price is not None else None,
            context_label="event plan",
        )

        # Verify prediction_context payload itself matches verified CatBoost record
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
            snap_val = pred_ctx.get(snap_key)
            if snap_val is not None and str(snap_val).strip().lower() != str(expected_val or "").strip().lower():
                raise HTTPException(
                    status_code=422,
                    detail=f"Event prediction context '{snap_key}' was altered and does not match verified CatBoost history.",
                )
        if pred_ctx.get("duration") is not None:
            if abs(float(pred_ctx["duration"]) - float(verified_record.get("duration") or 0)) > 0.02:
                raise HTTPException(
                    status_code=422,
                    detail="Event prediction context 'duration' was altered and does not match verified CatBoost history.",
                )

    try:
        linked_passenger_ids: list[int] = []

        if payload.travel_type == "INDIVIDUAL":
            indiv_pid = payload.passenger_id or (
                payload.passenger_ids[0] if payload.passenger_ids else None
            )
            indiv_draft = payload.passenger or (payload.passengers[0] if payload.passengers else None)
            if indiv_pid is not None:
                existing = db.get(Passenger, indiv_pid)
                if existing is None:
                    raise HTTPException(status_code=404, detail="Selected passenger does not exist.")
                linked_passenger_ids.append(int(existing.id))
            elif indiv_draft is not None:
                created_passenger = _create_passenger_in_tx(db, indiv_draft)
                linked_passenger_ids.append(int(created_passenger.id))
        else:
            for existing_id in payload.passenger_ids:
                existing = db.get(Passenger, existing_id)
                if existing is None:
                    raise HTTPException(
                        status_code=404, detail=f"Passenger {existing_id} does not exist."
                    )
                if int(existing.id) not in linked_passenger_ids:
                    linked_passenger_ids.append(int(existing.id))

            for item in payload.passengers:
                created_passenger = _create_passenger_in_tx(db, item)
                linked_passenger_ids.append(int(created_passenger.id))

        effective_count = (
            1
            if payload.travel_type == "INDIVIDUAL"
            else max(payload.passenger_count, len(linked_passenger_ids), 1)
        )

        event = Event(
            event_code=f"TMP-{uuid4().hex[:14]}",
            event_name=payload.event_name or "",
            event_type=payload.event_type or "Individual",
            travel_type=payload.travel_type,
            organizer_name=payload.organizer_name,
            source_city=payload.source_city,
            destination_city=payload.destination_city,
            departure_date=payload.departure_date,
            return_date=payload.return_date,
            passenger_count=effective_count,
            description=payload.description,
            status=payload.status,
        )
        db.add(event)
        db.flush()
        event.event_code = _format_event_code(int(event.id))

        for pid in linked_passenger_ids:
            db.add(EventPassenger(event_id=event.id, passenger_id=pid))

        if payload.event_budget is not None and payload.event_budget.allocated_amount > 0:
            resolved_budget_name = (
                (payload.event_budget.budget_name or "").strip()
                or f"{event.event_name or event.event_code} — Event Budget"
            )[:200]
            event_budget_row = Budget(
                budget_name=resolved_budget_name,
                budget_type="EVENT",
                event_id=int(event.id),
                passenger_id=None,
                allocated_amount=payload.event_budget.allocated_amount,
                currency="INR",
            )
            db.add(event_budget_row)
            db.flush()

        if payload.planner_metadata is not None and isinstance(payload.planner_metadata, dict):
            _save_event_planner_metadata_in_tx(db, int(event.id), payload.planner_metadata)
            db.flush()

        if payload.generate_initial_quotation:
            prelim_serialized = _serialize_event(db, event, include_financial_details=True)
            initial_qtn = _build_immutable_quotation_snapshot(
                event_serialized=prelim_serialized,
                planner_metadata=payload.planner_metadata,
                version_num=1,
                notes="Initial quotation generated upon final event confirmation.",
            )
            _save_event_quotations_list_in_tx(db, int(event.id), [initial_qtn])
            db.flush()

        db.commit()
        invalidate_notification_sync_cache()
        db.refresh(event)
        return _serialize_event(db, event, include_financial_details=True)
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate record conflict.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to create event record.") from exc


def update_event(db: Session, event_id: int, payload: EventUpdate) -> dict[str, Any]:
    row = db.get(Event, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    try:
        prev_status = normalize_event_status(row.status, "Planned")
    except ValueError:
        prev_status = row.status or "Planned"

    update_data = payload.model_dump(exclude_unset=True)
    payment_status_in = update_data.pop("payment_status", None)
    payment_method_in = update_data.pop("payment_method", None)
    payment_notes_in = update_data.pop("payment_notes", None)
    explicit_event_status = update_data.get("status")

    new_departure = update_data.get("departure_date", row.departure_date)
    new_return = update_data.get("return_date", row.return_date)
    if new_return is not None and new_return < new_departure:
        raise HTTPException(
            status_code=422, detail="return_date cannot be earlier than departure_date."
        )

    for field, value in update_data.items():
        setattr(row, field, value)

    try:
        from app.services.proposal_service import apply_event_payment_update_in_tx

        converted_to_paid = apply_event_payment_update_in_tx(
            db,
            event=row,
            payment_status=payment_status_in,
            payment_method=payment_method_in,
            payment_notes=payment_notes_in,
            explicit_event_status=explicit_event_status,
        )
        db.commit()
        db.refresh(row)

        next_status = row.status or "Planned"
        if converted_to_paid:
            try:
                settings = get_active_settings(db)
                if settings["notifications"].get("eventReminders"):
                    insert_notification_safe(
                        db,
                        category="travel_update",
                        severity="success",
                        title=f"Payment Settled & Receipt Unlocked: {row.event_name} ({row.event_code})",
                        message=f"Event payment status updated to Paid ({row.source_city} → {row.destination_city}). Official Payment Receipt is now available.",
                        entity_type="event",
                        entity_id=int(row.id),
                        dedupe_key=f"evt-paid-{row.id}-{int(time.time() * 1000)}",
                    )
                    db.commit()
            except Exception as notif_exc:
                logger.warning("Failed to emit paid conversion notification: %s", notif_exc)
        elif prev_status != next_status:
            try:
                settings = get_active_settings(db)
                if settings["notifications"].get("eventReminders"):
                    severity = (
                        "warning"
                        if next_status == "Cancelled"
                        else "success"
                        if next_status == "Completed"
                        else "info"
                    )
                    insert_notification_safe(
                        db,
                        category="travel_update",
                        severity=severity,
                        title=f"Event Status Updated: {row.event_name} ({row.event_code})",
                        message=f"Status changed from {prev_status} to {next_status} ({row.source_city} → {row.destination_city}).",
                        entity_type="event",
                        entity_id=int(row.id),
                        dedupe_key=f"evt-status-{row.id}-{prev_status}-{next_status}-{int(time.time() * 1000)}",
                    )
                    db.commit()
            except Exception as notif_exc:
                logger.warning("Failed to emit event status notification: %s", notif_exc)

        return _serialize_event(db, row, include_financial_details=True)
    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to update event record.") from exc


def delete_event(db: Session, event_id: int) -> JSONResponse | dict[str, Any]:
    row = db.get(Event, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    passengers_count = int(
        db.scalar(
            select(func.count()).select_from(EventPassenger).where(EventPassenger.event_id == event_id)
        )
        or 0
    )
    budgets_count = int(
        db.scalar(select(func.count()).select_from(Budget).where(Budget.event_id == event_id)) or 0
    )
    expenses_count = int(
        db.scalar(select(func.count()).select_from(Expense).where(Expense.event_id == event_id))
        or 0
    )

    if passengers_count > 0 or budgets_count > 0 or expenses_count > 0:
        parts: list[str] = []
        if passengers_count > 0:
            parts.append(f"{passengers_count} assigned passenger(s)")
        if budgets_count > 0:
            parts.append(f"{budgets_count} linked budget(s)")
        if expenses_count > 0:
            parts.append(f"{expenses_count} linked expense(s)")
        reason = (
            f"Cannot delete event {row.event_code} because dependent records exist ({', '.join(parts)}). "
            "Remove assigned passengers and unlink or delete associated financial records first."
        )
        return JSONResponse(
            status_code=409,
            content={
                "error": reason,
                "detail": reason,
                "dependencies": {
                    "passengers": passengers_count,
                    "budgets": budgets_count,
                    "expenses": expenses_count,
                },
            },
        )

    try:
        meta_row = db.get(AppSetting, _event_meta_key(event_id))
        if meta_row is not None:
            db.delete(meta_row)
        qtn_row = db.get(AppSetting, _event_quotations_key(event_id))
        if qtn_row is not None:
            db.delete(qtn_row)
        db.delete(row)
        db.commit()
        return {"deleted": True, "id": event_id}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete event record.") from exc


def list_event_quotations(db: Session, event_id: int) -> list[dict[str, Any]]:
    row = db.get(Event, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Event not found.")
    return _load_event_quotations_list(db, event_id)


def create_event_quotation(
    db: Session, event_id: int, payload: EventQuotationCreate | None = None
) -> dict[str, Any]:
    row = db.get(Event, event_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    try:
        if payload and payload.planner_metadata and isinstance(payload.planner_metadata, dict):
            _save_event_planner_metadata_in_tx(db, event_id, payload.planner_metadata)
            db.flush()

        serialized_event = _serialize_event(db, row, include_financial_details=True)
        existing_quotations = _load_event_quotations_list(db, event_id)
        next_version = len(existing_quotations) + 1

        new_quotation = _build_immutable_quotation_snapshot(
            event_serialized=serialized_event,
            planner_metadata=(
                payload.planner_metadata
                if payload and payload.planner_metadata
                else serialized_event.get("planner_metadata")
            ),
            version_num=next_version,
            notes=payload.notes if payload else None,
        )
        updated_list = [new_quotation, *existing_quotations]
        _save_event_quotations_list_in_tx(db, event_id, updated_list)
        db.commit()
        return new_quotation
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=500, detail="Failed to generate and store event quotation."
        ) from exc


def list_event_passengers(db: Session, event_id: int) -> list[dict[str, Any]]:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    rows = db.scalars(
        select(Passenger)
        .join(EventPassenger, EventPassenger.passenger_id == Passenger.id)
        .where(EventPassenger.event_id == event_id)
        .order_by(EventPassenger.id.asc())
    ).all()
    return [_passenger_base_dict(r) for r in rows]


def assign_passengers_to_event(
    db: Session, event_id: int, payload: EventPassengerAssignRequest
) -> list[dict[str, Any]]:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found.")

    try:
        target_ids: list[int] = []
        if payload.passenger_id is not None:
            target_ids.append(payload.passenger_id)
        for pid in payload.passenger_ids:
            if pid not in target_ids:
                target_ids.append(pid)

        if event.travel_type == "INDIVIDUAL":
            current_cnt = int(
                db.scalar(
                    select(func.count())
                    .select_from(EventPassenger)
                    .where(EventPassenger.event_id == event_id)
                )
                or 0
            )
            adding_cnt = len(target_ids) + (1 if payload.passenger is not None else 0)
            if current_cnt + adding_cnt > 1:
                raise HTTPException(
                    status_code=409,
                    detail="Individual events can only have one assigned passenger. Remove the existing passenger before assigning another.",
                )

        for pid in target_ids:
            p = db.get(Passenger, pid)
            if p is None:
                raise HTTPException(status_code=404, detail=f"Passenger {pid} not found.")
            existing_link = db.scalar(
                select(EventPassenger).where(
                    EventPassenger.event_id == event_id,
                    EventPassenger.passenger_id == pid,
                )
            )
            if existing_link is not None:
                raise HTTPException(
                    status_code=409,
                    detail=f"Passenger {p.passenger_code} is already assigned to this event.",
                )
            db.add(EventPassenger(event_id=event_id, passenger_id=pid))

        if payload.passenger is not None:
            created = _create_passenger_in_tx(db, payload.passenger)
            db.add(EventPassenger(event_id=event_id, passenger_id=created.id))

        db.commit()
        return list_event_passengers(db, event_id)
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Passenger is already assigned to this event."
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to assign passenger to event.") from exc


def remove_passenger_from_event(db: Session, event_id: int, passenger_id: int) -> dict[str, Any]:
    link = db.scalar(
        select(EventPassenger).where(
            EventPassenger.event_id == event_id,
            EventPassenger.passenger_id == passenger_id,
        )
    )
    if link is None:
        raise HTTPException(
            status_code=404, detail="Passenger assignment not found for this event."
        )
    try:
        db.delete(link)
        db.commit()
        return {"removed": True, "event_id": event_id, "passenger_id": passenger_id}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=500, detail="Failed to remove passenger from event."
        ) from exc


# ---------------------------------------------------------------------------
# Budgets CRUD
# ---------------------------------------------------------------------------


def _validate_foreign_refs(
    db: Session,
    *,
    budget_id: int | None = None,
    event_id: int | None = None,
    passenger_id: int | None = None,
) -> None:
    if budget_id is not None and db.get(Budget, budget_id) is None:
        raise HTTPException(status_code=404, detail=f"Budget {budget_id} not found.")
    if event_id is not None and db.get(Event, event_id) is None:
        raise HTTPException(status_code=404, detail=f"Event {event_id} not found.")
    if passenger_id is not None and db.get(Passenger, passenger_id) is None:
        raise HTTPException(status_code=404, detail=f"Passenger {passenger_id} not found.")


def list_budgets(
    db: Session,
    *,
    search: str | None = None,
    budget_type: str | None = None,
    event_id: int | None = None,
    passenger_id: int | None = None,
    status: str | None = None,
    sort_by: str | None = None,
    sort_dir: str | None = None,
) -> list[dict[str, Any]]:
    exp_subq = (
        select(
            Expense.budget_id.label("budget_id"),
            func.coalesce(func.sum(Expense.amount), 0).label("actual_expenses"),
            func.count(Expense.id).label("expenses_count"),
        )
        .where(Expense.budget_id.isnot(None))
        .group_by(Expense.budget_id)
        .subquery()
    )

    actual_col = func.coalesce(exp_subq.c.actual_expenses, 0)
    stmt = (
        select(
            Budget,
            Event.event_code,
            Event.event_name,
            Event.travel_type.label("event_travel_type"),
            Event.status.label("event_status"),
            Event.source_city,
            Event.destination_city,
            Event.departure_date,
            Passenger.passenger_code,
            Passenger.full_name.label("passenger_name"),
            Passenger.email.label("passenger_email"),
            actual_col.label("actual_expenses"),
            func.coalesce(exp_subq.c.expenses_count, 0).label("expenses_count"),
        )
        .outerjoin(Event, Event.id == Budget.event_id)
        .outerjoin(Passenger, Passenger.id == Budget.passenger_id)
        .outerjoin(exp_subq, exp_subq.c.budget_id == Budget.id)
    )

    if search and search.strip():
        pattern = f"%{search.strip()[:120]}%"
        stmt = stmt.where(
            or_(
                Budget.budget_name.like(pattern),
                func.concat("BDG", func.lpad(Budget.id, 4, "0")).like(pattern),
                Event.event_name.like(pattern),
                Event.event_code.like(pattern),
                Passenger.full_name.like(pattern),
                Passenger.passenger_code.like(pattern),
            )
        )

    if budget_type and budget_type.strip():
        bt = budget_type.strip()
        if bt not in ("INDIVIDUAL", "EVENT"):
            raise HTTPException(
                status_code=422, detail="budget_type filter must be INDIVIDUAL or EVENT."
            )
        stmt = stmt.where(Budget.budget_type == bt)

    if event_id is not None:
        stmt = stmt.where(Budget.event_id == event_id)

    if passenger_id is not None:
        stmt = stmt.where(Budget.passenger_id == passenger_id)

    sort_map: dict[str, Any] = {
        "created_at": Budget.created_at,
        "id": Budget.id,
        "budget_name": Budget.budget_name,
        "budget_type": Budget.budget_type,
        "allocated_amount": Budget.allocated_amount,
        "actual_expenses": actual_col,
        "remaining_balance": Budget.allocated_amount - actual_col,
        "utilization_pct": (actual_col / Budget.allocated_amount),
    }
    sort_col = sort_map.get(sort_by or "created_at", Budget.created_at)
    order_fn = asc if (sort_dir and sort_dir.upper() == "ASC") else desc
    stmt = stmt.order_by(order_fn(sort_col), Budget.id.desc())

    rows = db.execute(stmt).all()
    serialized = [
        _format_budget_row(
            r[0],
            event_code=r.event_code,
            event_name=r.event_name,
            event_travel_type=r.event_travel_type,
            event_status=r.event_status,
            source_city=r.source_city,
            destination_city=r.destination_city,
            departure_date=r.departure_date,
            passenger_code=r.passenger_code,
            passenger_name=r.passenger_name,
            passenger_email=r.passenger_email,
            actual_expenses=r.actual_expenses,
            expenses_count=r.expenses_count,
        )
        for r in rows
    ]

    if status and status.strip():
        st = status.strip()
        if st in ("none", "healthy"):
            serialized = [b for b in serialized if b["alert_level"] == "none"]
        elif st == "warning_75":
            serialized = [b for b in serialized if b["alert_level"] == "warning_75"]
        elif st == "critical_90":
            serialized = [b for b in serialized if b["alert_level"] == "critical_90"]
        elif st == "overspent":
            serialized = [b for b in serialized if b["alert_level"] == "overspent"]
        elif st == "at_risk":
            serialized = [b for b in serialized if b["alert_level"] != "none"]
        else:
            raise HTTPException(
                status_code=422,
                detail="Invalid status filter. Allowed values: healthy, warning_75, critical_90, overspent, at_risk.",
            )

    return serialized


def get_budget_by_id(db: Session, budget_id: int) -> dict[str, Any]:
    item = fetch_serialized_budget_by_id(db, budget_id, include_expenses=True)
    if item is None:
        raise HTTPException(status_code=404, detail="Budget not found.")
    return item


def create_budget(db: Session, payload: BudgetCreate) -> dict[str, Any]:
    _validate_foreign_refs(db, event_id=payload.event_id, passenger_id=payload.passenger_id)
    budget = Budget(
        budget_name=payload.budget_name,
        budget_type=payload.budget_type,
        event_id=payload.event_id,
        passenger_id=payload.passenger_id,
        allocated_amount=payload.allocated_amount,
        currency=payload.currency,
    )
    try:
        db.add(budget)
        db.commit()
        db.refresh(budget)
        created = fetch_serialized_budget_by_id(db, int(budget.id), include_expenses=True)
        assert created is not None
        return created
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to create budget.") from exc


def update_budget(db: Session, budget_id: int, payload: BudgetUpdate) -> dict[str, Any]:
    row = db.get(Budget, budget_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Budget not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "budget_type" in update_data and update_data["budget_type"] != row.budget_type:
        raise HTTPException(
            status_code=409,
            detail="Budget ownership cannot be silently changed. Create a new budget to assign a different type.",
        )
    if "event_id" in update_data and update_data["event_id"] != row.event_id:
        raise HTTPException(
            status_code=409,
            detail="Associated event ownership cannot be changed after budget creation.",
        )
    if "passenger_id" in update_data and update_data["passenger_id"] != row.passenger_id:
        raise HTTPException(
            status_code=409,
            detail="Associated passenger ownership cannot be changed after budget creation.",
        )

    for field in ("budget_name", "allocated_amount", "currency"):
        if field in update_data and update_data[field] is not None:
            setattr(row, field, update_data[field])

    try:
        db.commit()
        updated = fetch_serialized_budget_by_id(db, budget_id, include_expenses=True)
        assert updated is not None
        return updated
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to update budget.") from exc


def delete_budget(db: Session, budget_id: int) -> JSONResponse | dict[str, Any]:
    row = db.get(Budget, budget_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Budget not found.")

    agg = db.execute(
        select(func.count(Expense.id), func.coalesce(func.sum(Expense.amount), 0)).where(
            Expense.budget_id == budget_id
        )
    ).one()
    expenses_count = int(agg[0] or 0)
    expenses_total = float(agg[1] or 0)
    if expenses_count > 0:
        bcode = _format_budget_code(budget_id)
        reason = (
            f"Cannot delete budget {bcode} ({row.budget_name}) because {expenses_count} "
            f"associated expense record(s) (₹{_format_inr(expenses_total)}) would be orphaned. "
            "Reassign or remove those expenses first."
        )
        return JSONResponse(
            status_code=409,
            content={
                "error": reason,
                "detail": reason,
                "dependencies": {
                    "expenses": expenses_count,
                    "total_amount": expenses_total,
                },
            },
        )

    try:
        db.delete(row)
        db.commit()
        return {"deleted": True, "id": budget_id}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete budget.") from exc


# ---------------------------------------------------------------------------
# Expenses CRUD & Budget/Notification Integration
# ---------------------------------------------------------------------------


def list_expenses(
    db: Session,
    *,
    search: str | None = None,
    category: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    budget_id: str | None = None,
    event_id: str | None = None,
    passenger_id: str | None = None,
    sort_by: str | None = None,
    sort_dir: str | None = None,
) -> list[dict[str, Any]]:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(status_code=422, detail="date_from cannot be later than date_to.")

    stmt = (
        select(
            Expense,
            Budget.budget_name,
            Budget.budget_type,
            Budget.allocated_amount.label("budget_allocated_amount"),
            Event.event_code,
            Event.event_name,
            Passenger.passenger_code,
            Passenger.full_name.label("passenger_name"),
        )
        .outerjoin(Budget, Budget.id == Expense.budget_id)
        .outerjoin(Event, Event.id == Expense.event_id)
        .outerjoin(Passenger, Passenger.id == Expense.passenger_id)
    )

    if search and search.strip():
        pattern = f"%{search.strip()[:120]}%"
        stmt = stmt.where(
            or_(
                Expense.description.like(pattern),
                Expense.category.like(pattern),
                func.concat("EXP", func.lpad(Expense.id, 4, "0")).like(pattern),
                Budget.budget_name.like(pattern),
                Event.event_name.like(pattern),
                Event.event_code.like(pattern),
                Passenger.full_name.like(pattern),
                Passenger.passenger_code.like(pattern),
            )
        )

    if category and category.strip():
        stmt = stmt.where(Expense.category == category.strip()[:80])

    if date_from is not None:
        stmt = stmt.where(Expense.expense_date >= date_from)

    if date_to is not None:
        stmt = stmt.where(Expense.expense_date <= date_to)

    b_is_none, b_val = _parse_optional_filter_id(budget_id, "budget_id")
    if b_is_none:
        stmt = stmt.where(Expense.budget_id.is_(None))
    elif b_val is not None:
        stmt = stmt.where(Expense.budget_id == b_val)

    e_is_none, e_val = _parse_optional_filter_id(event_id, "event_id")
    if e_is_none:
        stmt = stmt.where(Expense.event_id.is_(None))
    elif e_val is not None:
        stmt = stmt.where(Expense.event_id == e_val)

    p_is_none, p_val = _parse_optional_filter_id(passenger_id, "passenger_id")
    if p_is_none:
        stmt = stmt.where(Expense.passenger_id.is_(None))
    elif p_val is not None:
        stmt = stmt.where(Expense.passenger_id == p_val)

    sort_map: dict[str, Any] = {
        "expense_date": Expense.expense_date,
        "amount": Expense.amount,
        "category": Expense.category,
        "created_at": Expense.created_at,
        "id": Expense.id,
    }
    sort_col = sort_map.get(sort_by or "expense_date", Expense.expense_date)
    order_fn = asc if (sort_dir and sort_dir.upper() == "ASC") else desc
    stmt = stmt.order_by(order_fn(sort_col), Expense.id.desc())

    rows = db.execute(stmt).all()
    return [
        _format_expense_row(
            r[0],
            budget_name=r.budget_name,
            budget_type=r.budget_type,
            budget_allocated_amount=r.budget_allocated_amount,
            event_code=r.event_code,
            event_name=r.event_name,
            passenger_code=r.passenger_code,
            passenger_name=r.passenger_name,
        )
        for r in rows
    ]


def get_expense_by_id(db: Session, expense_id: int) -> dict[str, Any]:
    item = fetch_serialized_expense_by_id(db, expense_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Expense not found.")
    return item


def create_expense(db: Session, payload: ExpenseCreate) -> dict[str, Any]:
    _validate_foreign_refs(
        db,
        budget_id=payload.budget_id,
        event_id=payload.event_id,
        passenger_id=payload.passenger_id,
    )
    expense = Expense(
        budget_id=payload.budget_id,
        event_id=payload.event_id,
        passenger_id=payload.passenger_id,
        category=payload.category,
        description=payload.description,
        amount=payload.amount,
        expense_date=payload.expense_date,
    )
    try:
        db.add(expense)
        db.commit()
        db.refresh(expense)
        created = fetch_serialized_expense_by_id(db, int(expense.id))
        assert created is not None
        updated_budgets = _fetch_affected_budgets(db, [payload.budget_id])

        try:
            settings = get_active_settings(db)
            if settings["notifications"].get("expenseAlerts"):
                overspent = next((b for b in updated_budgets if b.get("is_overspent")), None)
                budget_suffix = f" · Budget: {created['budget_name']}" if created.get("budget_name") else ""
                insert_notification_safe(
                    db,
                    category="expense_alert",
                    severity="warning" if overspent else "success",
                    title=f"Expense Recorded: {created['expense_code']} (₹{_format_inr(created['amount'])})",
                    message=f"{created['category']} — {created['description']}{budget_suffix}.",
                    entity_type="expense",
                    entity_id=int(created["id"]),
                    dedupe_key=f"exp-create-{created['id']}",
                )
                if overspent:
                    insert_notification_safe(
                        db,
                        category="expense_alert",
                        severity="error",
                        title=f"Expense Caused Overspending: {overspent['budget_name']} ({overspent['budget_code']})",
                        message=(
                            f"Recording {created['expense_code']} (₹{_format_inr(created['amount'])}) "
                            f"pushed total spending to ₹{_format_inr(overspent['actual_expenses'])} "
                            f"against ₹{_format_inr(overspent['allocated_amount'])}."
                        ),
                        entity_type="budget",
                        entity_id=int(overspent["id"]),
                        dedupe_key=f"exp-overspend-{created['id']}-{overspent['id']}",
                    )
                db.commit()
        except Exception as notif_exc:
            logger.warning("Failed to emit expense create notification: %s", notif_exc)

        return {
            **created,
            "updated_budgets": updated_budgets,
        }
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to record expense.") from exc


def update_expense(db: Session, expense_id: int, payload: ExpenseUpdate) -> dict[str, Any]:
    row = db.get(Expense, expense_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Expense not found.")

    previous_budget_id = int(row.budget_id) if row.budget_id else None
    update_data = payload.model_dump(exclude_unset=True)
    next_budget_id = update_data.get("budget_id", previous_budget_id)
    next_event_id = update_data.get("event_id", int(row.event_id) if row.event_id else None)
    next_pax_id = update_data.get("passenger_id", int(row.passenger_id) if row.passenger_id else None)

    _validate_foreign_refs(
        db,
        budget_id=next_budget_id,
        event_id=next_event_id,
        passenger_id=next_pax_id,
    )

    for field, value in update_data.items():
        setattr(row, field, value)

    try:
        db.commit()
        updated = fetch_serialized_expense_by_id(db, expense_id)
        assert updated is not None
        updated_budgets = _fetch_affected_budgets(db, [previous_budget_id, next_budget_id])

        try:
            settings = get_active_settings(db)
            if settings["notifications"].get("expenseAlerts"):
                overspent = next((b for b in updated_budgets if b.get("is_overspent")), None)
                stamp = int(time.time() * 1000)
                insert_notification_safe(
                    db,
                    category="expense_alert",
                    severity="warning" if overspent else "info",
                    title=f"Expense Updated: {updated['expense_code']} (₹{_format_inr(updated['amount'])})",
                    message=f"{updated['category']} — {updated['description']} ({updated['expense_date']}).",
                    entity_type="expense",
                    entity_id=expense_id,
                    dedupe_key=f"exp-update-{expense_id}-{stamp}",
                )
                if overspent:
                    insert_notification_safe(
                        db,
                        category="expense_alert",
                        severity="error",
                        title=f"Expense Update Caused Overspending: {overspent['budget_name']} ({overspent['budget_code']})",
                        message=(
                            f"Updating {updated['expense_code']} to ₹{_format_inr(updated['amount'])} "
                            f"resulted in ₹{_format_inr(overspent['actual_expenses'])} spent "
                            f"against ₹{_format_inr(overspent['allocated_amount'])}."
                        ),
                        entity_type="budget",
                        entity_id=int(overspent["id"]),
                        dedupe_key=f"exp-update-overspend-{expense_id}-{overspent['id']}-{stamp}",
                    )
                db.commit()
        except Exception as notif_exc:
            logger.warning("Failed to emit expense update notification: %s", notif_exc)

        return {
            **updated,
            "updated_budgets": updated_budgets,
        }
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to update expense.") from exc


def delete_expense(db: Session, expense_id: int) -> dict[str, Any]:
    row = db.get(Expense, expense_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Expense not found.")

    linked_budget_id = int(row.budget_id) if row.budget_id else None
    snapshot_cat = str(row.category or "Other")
    snapshot_desc = str(row.description or "")
    snapshot_amt = float(row.amount)
    snapshot_date = _iso_date(row.expense_date) or ""

    try:
        db.delete(row)
        db.commit()
        updated_budgets = _fetch_affected_budgets(db, [linked_budget_id])

        try:
            settings = get_active_settings(db)
            if settings["notifications"].get("expenseAlerts"):
                exp_code = _format_expense_code(expense_id)
                insert_notification_safe(
                    db,
                    category="expense_alert",
                    severity="info",
                    title=f"Expense Deleted: {exp_code} (₹{_format_inr(snapshot_amt)})",
                    message=f'Removed {snapshot_cat} expense "{snapshot_desc}" dated {snapshot_date}.',
                    entity_type="expense",
                    entity_id=expense_id,
                    dedupe_key=f"exp-delete-{expense_id}-{int(time.time() * 1000)}",
                )
                db.commit()
        except Exception as notif_exc:
            logger.warning("Failed to emit expense delete notification: %s", notif_exc)

        return {"deleted": True, "id": expense_id, "updated_budgets": updated_budgets}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete expense.") from exc
