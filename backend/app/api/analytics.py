"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.catboost_service import get_prediction_history
from app.services.travel_service import (
    list_budgets,
    list_events,
    list_expenses,
    list_passengers,
)

router = APIRouter(prefix="/api", tags=["Analytics & Reports"])


@router.get("/analytics/summary")
def get_analytics_summary(db: Session = Depends(get_db)):
    budgets = list_budgets(db)
    expenses = list_expenses(db)
    events = list_events(db)
    passengers = list_passengers(db)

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
            "events_count": len(events),
            "passengers_count": len(passengers),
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
    events = list_events(db)
    passengers = list_passengers(db)
    budgets = list_budgets(db)
    expenses = list_expenses(db)
    history = get_prediction_history()
    predictions = history.get("predictions", [])

    total_allocated = round(sum(float(b["allocated_amount"]) for b in budgets), 2)
    total_expenses = round(sum(float(e["amount"]) for e in expenses), 2)
    remaining_budget = round(total_allocated - total_expenses, 2)
    utilization_pct = (
        round((total_expenses / total_allocated) * 1000) / 10 if total_allocated > 0 else 0.0
    )

    upcoming_events = sum(1 for e in events if e.get("status") in ("Planned", "Confirmed", "Ongoing"))
    completed_events = sum(1 for e in events if e.get("status") == "Completed")
    assigned_passengers = sum(1 for p in passengers if int(p.get("assigned_events_count") or 0) > 0)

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
            "total_events": len(events),
            "upcoming_events": upcoming_events,
            "completed_events": completed_events,
            "total_passengers": len(passengers),
            "assigned_passengers": assigned_passengers,
            "total_allocated_budget": total_allocated,
            "total_expenses": total_expenses,
            "remaining_budget": remaining_budget,
            "budget_utilization_pct": utilization_pct,
            "total_budgets": len(budgets),
            "total_expense_records": len(expenses),
            "total_fare_predictions": len(predictions),
            "average_predicted_fare": avg_predicted_fare,
        },
        "availability": {
            "executive_summary": len(events) > 0 or len(passengers) > 0 or len(budgets) > 0 or len(expenses) > 0,
            "events": len(events) > 0,
            "passengers": len(passengers) > 0,
            "budgets": len(budgets) > 0,
            "expenses": len(expenses) > 0,
            "financial": len(budgets) > 0 or len(expenses) > 0,
            "predictions": len(predictions) > 0,
        },
    }
