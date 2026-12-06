"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.travel import Budget, Event, EventPassenger, Expense, Passenger
from app.services.catboost_service import get_prediction_history
from app.services.travel_service import list_budgets, list_expenses

router = APIRouter(prefix="/api", tags=["Analytics & Reports"])


@router.get("/analytics/summary")
def get_analytics_summary(db: Session = Depends(get_db)):
    budgets = list_budgets(db)
    expenses = list_expenses(db)
    counts_row = db.execute(
        select(
            select(func.count()).select_from(Event).scalar_subquery().label("events_count"),
            select(func.count()).select_from(Passenger).scalar_subquery().label("passengers_count"),
        )
    ).one()
    events_count = int(counts_row.events_count or 0)
    passengers_count = int(counts_row.passengers_count or 0)

    total_allocated = round(sum(float(b["allocated_amount"]) for b in budgets), 2)
    total_expenses = round(sum(float(e["amount"]) for e in expenses), 2)
    remaining_balance = round(total_allocated - total_expenses, 2)
    utilization_pct = (
        round((total_expenses / total_allocated) * 1000) / 10 if total_allocated > 0 else 0.0
    )
    overspent_count = sum(1 for b in budgets if b.get("is_overspent"))

    cat_map: dict[str, dict[str, Any]] = {}
    month_map: dict[str, dict[str, Any]] = {}
    for exp in expenses:
        cat = str(exp.get("category") or "Other")
        amt = float(exp.get("amount") or 0)
        if cat not in cat_map:
            cat_map[cat] = {"category": cat, "total": 0.0, "count": 0}
        cat_map[cat]["total"] += amt
        cat_map[cat]["count"] += 1

        exp_date = str(exp.get("expense_date") or "")
        month_key = exp_date[:7] if len(exp_date) >= 7 else "Unknown"
        if month_key not in month_map:
            month_map[month_key] = {"month": month_key, "total": 0.0, "count": 0}
        month_map[month_key]["total"] += amt
        month_map[month_key]["count"] += 1

    category_breakdown = sorted(
        [
            {
                "category": entry["category"],
                "total": round(entry["total"], 2),
                "count": entry["count"],
                "share_pct": (
                    round((entry["total"] / total_expenses) * 1000) / 10
                    if total_expenses > 0
                    else 0.0
                ),
            }
            for entry in cat_map.values()
        ],
        key=lambda item: item["total"],
        reverse=True,
    )

    monthly_trend = sorted(
        [
            {"month": k, "total": round(v["total"], 2), "count": v["count"]}
            for k, v in month_map.items()
        ],
        key=lambda item: item["month"],
    )

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "currency": "INR",
        "overview": {
            "total_allocated_budget": total_allocated,
            "total_actual_expenses": total_expenses,
            "total_remaining_budget": remaining_balance,
            "overall_utilization_pct": utilization_pct,
            "budgets_count": len(budgets),
            "expenses_count": len(expenses),
            "overspent_budgets_count": overspent_count,
            "events_count": events_count,
            "passengers_count": passengers_count,
        },
        "category_breakdown": category_breakdown,
        "monthly_trend": monthly_trend,
        "budget_utilization": [
            {
                "id": b["id"],
                "budget_code": b["budget_code"],
                "budget_name": b["budget_name"],
                "budget_type": b["budget_type"],
                "allocated_amount": b["allocated_amount"],
                "actual_expenses": b["actual_expenses"],
                "remaining_balance": b["remaining_balance"],
                "utilization_pct": b["utilization_pct"],
                "status": b["status"],
            }
            for b in budgets
        ],
    }


@router.get("/reports/summary")
def get_reports_summary(db: Session = Depends(get_db)):
    status_rows = db.execute(
        select(Event.status, func.count(Event.id)).group_by(Event.status)
    ).all()
    total_events = sum(int(cnt or 0) for _, cnt in status_rows)
    upcoming_events = sum(
        int(cnt or 0) for st, cnt in status_rows if st in ("Planned", "Confirmed", "Ongoing")
    )
    completed_events = sum(int(cnt or 0) for st, cnt in status_rows if st == "Completed")

    pax_counts = db.execute(
        select(
            select(func.count()).select_from(Passenger).scalar_subquery().label("total_passengers"),
            select(func.count(func.distinct(EventPassenger.passenger_id)))
            .select_from(EventPassenger)
            .scalar_subquery()
            .label("assigned_passengers"),
        )
    ).one()
    budget_agg = db.execute(
        select(func.coalesce(func.sum(Budget.allocated_amount), 0), func.count(Budget.id))
    ).one()
    expense_agg = db.execute(
        select(func.coalesce(func.sum(Expense.amount), 0), func.count(Expense.id))
    ).one()

    total_passengers = int(pax_counts.total_passengers or 0)
    assigned_passengers = int(pax_counts.assigned_passengers or 0)
    total_allocated = round(float(budget_agg[0] or 0), 2)
    total_budgets = int(budget_agg[1] or 0)
    total_expenses = round(float(expense_agg[0] or 0), 2)
    total_expense_records = int(expense_agg[1] or 0)

    history = get_prediction_history()
    predictions = history.get("predictions", [])

    remaining_budget = round(total_allocated - total_expenses, 2)
    utilization_pct = (
        round((total_expenses / total_allocated) * 1000) / 10 if total_allocated > 0 else 0.0
    )

    avg_predicted_fare = (
        round(
            sum(float(item.get("predicted_price") or 0) for item in predictions) / len(predictions),
            2,
        )
        if predictions
        else None
    )

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "currency": "INR",
        "executive_summary": {
            "total_events": total_events,
            "upcoming_events": upcoming_events,
            "completed_events": completed_events,
            "total_passengers": total_passengers,
            "assigned_passengers": assigned_passengers,
            "total_allocated_budget": total_allocated,
            "total_expenses": total_expenses,
            "remaining_budget": remaining_budget,
            "budget_utilization_pct": utilization_pct,
            "total_budgets": total_budgets,
            "total_expense_records": total_expense_records,
            "total_fare_predictions": len(predictions),
            "average_predicted_fare": avg_predicted_fare,
        },
        "availability": {
            "executive_summary": total_events > 0
            or total_passengers > 0
            or total_budgets > 0
            or total_expense_records > 0,
            "events": total_events > 0,
            "passengers": total_passengers > 0,
            "budgets": total_budgets > 0,
            "expenses": total_expense_records > 0,
            "financial": total_budgets > 0 or total_expense_records > 0,
            "predictions": len(predictions) > 0,
        },
    }
