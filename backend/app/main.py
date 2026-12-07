"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import datetime, timezone
import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.analytics import router as analytics_router
from app.api.bookings import router as bookings_router
from app.api.budgets import router as budgets_router
from app.api.database import router as database_router
from app.api.events import router as events_router
from app.api.expenses import router as expenses_router
from app.api.fare import router as fare_router
from app.api.notifications import router as notifications_router
from app.api.passengers import router as passengers_router
from app.api.proposals import router as proposals_router
from app.api.settings import router as settings_router
from app.core.config import get_allowed_origins, get_tidb_settings
from app.db.session import get_session_factory
from app.services.catboost_service import get_prediction_history
from app.services.settings_notifications_service import _format_inr
from app.services.travel_service import get_dashboard_summary_records

app = FastAPI(
    title="SKYBUDGET FastAPI Backend",
    description="Intelligent Airfare Estimation & Event Travel Management API powered by CatBoost 7000 and TiDB Cloud",
    version="2.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "Authorization"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
    payload = {"error": detail, "detail": exc.detail}
    return JSONResponse(status_code=exc.status_code, content=payload)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    messages = []
    for err in exc.errors():
        loc = " -> ".join(str(part) for part in err.get("loc", []) if part != "body")
        msg = err.get("msg", "Invalid value")
        messages.append(f"{loc}: {msg}" if loc else msg)
    combined = "; ".join(messages) if messages else "Input validation failed."
    return JSONResponse(
        status_code=422,
        content={"error": combined, "detail": jsonable_encoder(exc.errors())},
    )


app.include_router(fare_router)
app.include_router(database_router)
app.include_router(passengers_router)
app.include_router(events_router)
app.include_router(budgets_router)
app.include_router(expenses_router)
app.include_router(notifications_router)
app.include_router(settings_router)
app.include_router(analytics_router)
app.include_router(proposals_router)
app.include_router(bookings_router)


@app.get("/")
def read_root():
    return {
        "app": "SKYBUDGET FastAPI Backend",
        "backend_status": "ok",
        "model_provider": "CatBoost",
    }


@app.get("/health")
def backend_health():
    return {"backend_status": "ok"}


@app.get("/api/health")
def api_health():
    raw_port = os.getenv("FASTAPI_PORT") or os.getenv("PORT") or "8000"
    try:
        port_num = int(raw_port)
    except ValueError:
        port_num = 8000
    return {
        "status": "ok",
        "connected": True,
        "service": "SKYBUDGET FastAPI Backend",
        "runtime": "python-fastapi",
        "port": port_num,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/dashboard/summary")
def dashboard_summary():
    history = get_prediction_history()
    predictions = history["predictions"]
    prediction_activities = [
        {
            "id": f"ACT-{item['id']}",
            "type": "fare_prediction",
            "title": f"CatBoost fare predicted: {item['source_city']} to {item['destination_city']} ({item['flight']})",
            "detail": f"{item['airline']} · {item['class']} · ₹{item['predicted_price']:.2f}",
            "timestamp": item["createdAt"],
        }
        for item in predictions[:10]
    ]

    cfg = get_tidb_settings()
    factory = get_session_factory() if cfg.is_configured else None
    if not cfg.is_configured or factory is None:
        return {
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "databaseConnected": False,
            "databaseMessage": "Database credentials are not configured in backend environment variables.",
            "events": [],
            "travellers": [],
            "budgets": [],
            "expenses": [],
            "predictions": predictions,
            "activities": prediction_activities,
        }

    db = factory()
    try:
        db.execute(text("SELECT 1")).scalar()
        summary_data = get_dashboard_summary_records(db)
        db_events = summary_data["events"]
        db_passengers = summary_data["passengers"]
        db_budgets = summary_data["budgets"]
        db_expenses = summary_data["expenses"]

        events_payload = [
            {
                "id": evt["id"],
                "eventCode": evt["event_code"],
                "name": evt["event_name"],
                "eventType": evt["event_type"],
                "travelType": evt["travel_type"],
                "sourceCity": evt["source_city"],
                "destinationCity": evt["destination_city"],
                "destination": evt["destination_city"],
                "location": f"{evt['source_city']} → {evt['destination_city']}",
                "departureDate": evt["departure_date"],
                "returnDate": evt["return_date"],
                "travellersCount": (
                    evt["assigned_passengers_count"]
                    if int(evt.get("assigned_passengers_count") or 0) > 0
                    else int(evt.get("passenger_count") or 0)
                ),
                "status": evt["status"],
                "createdAt": evt.get("created_at"),
            }
            for evt in db_events
        ]

        travellers_payload = [
            {
                "id": p["id"],
                "passengerCode": p["passenger_code"],
                "name": p["full_name"],
                "email": p.get("email"),
                "status": "Active",
                "createdAt": p.get("created_at"),
            }
            for p in db_passengers
        ]

        budgets_payload = [
            {
                "id": b["id"],
                "name": b["budget_name"],
                "budgetType": b["budget_type"],
                "eventId": b.get("event_id"),
                "passengerId": b.get("passenger_id"),
                "amount": float(b["allocated_amount"]),
                "currency": b.get("currency") or "INR",
                "createdAt": b.get("created_at"),
            }
            for b in db_budgets
        ]

        expenses_payload = [
            {
                "id": e["id"],
                "budgetId": e.get("budget_id"),
                "eventId": e.get("event_id"),
                "passengerId": e.get("passenger_id"),
                "category": e["category"],
                "description": e["description"],
                "amount": float(e["amount"]),
                "date": e["expense_date"],
                "createdAt": e.get("created_at"),
            }
            for e in db_expenses
        ]

        recent_events = sorted(
            db_events,
            key=lambda item: str(item.get("created_at") or ""),
            reverse=True,
        )

        db_activities = (
            [
                {
                    "id": f"EVT-ACT-{evt['id']}",
                    "type": "event",
                    "title": f"{'Group' if evt['travel_type'] == 'GROUP' else 'Individual'} event {evt['event_code']}: {evt['event_name']}",
                    "detail": f"{evt['source_city']} → {evt['destination_city']} · {evt['status']}",
                    "timestamp": evt.get("created_at") or "",
                }
                for evt in recent_events[:5]
            ]
            + [
                {
                    "id": f"PAX-ACT-{p['id']}",
                    "type": "passenger",
                    "title": f"Passenger registered ({p['passenger_code']}): {p['full_name']}",
                    "detail": " · ".join(
                        [v for v in [p.get("preferred_airline"), p.get("preferred_class")] if v]
                    )
                    or "Registered in directory",
                    "timestamp": p.get("created_at") or "",
                }
                for p in db_passengers[:4]
            ]
            + [
                {
                    "id": f"BDG-ACT-{b['id']}",
                    "type": "budget",
                    "title": f"{'Event' if b['budget_type'] == 'EVENT' else 'Individual'} budget created: {b['budget_name']}",
                    "detail": f"₹{_format_inr(b['allocated_amount'])}",
                    "timestamp": b.get("created_at") or "",
                }
                for b in db_budgets[:4]
            ]
            + [
                {
                    "id": f"EXP-ACT-{exp['id']}",
                    "type": "expense",
                    "title": f"Expense recorded ({exp['category']}): {exp['description']}",
                    "detail": f"₹{_format_inr(exp['amount'])}",
                    "timestamp": exp.get("created_at") or "",
                }
                for exp in db_expenses[:5]
            ]
        )

        combined_activities = sorted(
            db_activities + prediction_activities,
            key=lambda item: str(item.get("timestamp") or ""),
            reverse=True,
        )[:12]

        return {
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "databaseConnected": True,
            "databaseMessage": f"Connected to TiDB database '{cfg.database}'.",
            "events": events_payload,
            "travellers": travellers_payload,
            "budgets": budgets_payload,
            "expenses": expenses_payload,
            "predictions": predictions,
            "activities": combined_activities,
        }
    except SQLAlchemyError:
        return {
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "databaseConnected": False,
            "databaseMessage": "Database query failed while aggregating dashboard summary.",
            "events": [],
            "travellers": [],
            "budgets": [],
            "expenses": [],
            "predictions": predictions,
            "activities": prediction_activities,
        }
    finally:
        db.close()
