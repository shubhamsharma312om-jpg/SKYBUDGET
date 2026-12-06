"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from copy import deepcopy
from datetime import date, datetime, timezone
import json
import time
from typing import Any
from uuid import uuid4
from zoneinfo import ZoneInfo
from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.orm import Session

from app.core.config import get_tidb_settings
from app.models.travel import AppSetting, Budget, Event, Expense, Notification, Passenger

_NOTIFICATION_SYNC_COOLDOWN_SECONDS = 20.0
_last_notification_sync_ts: float = 0.0


def invalidate_notification_sync_cache() -> None:
    global _last_notification_sync_ts
    _last_notification_sync_ts = 0.0

DEFAULT_APP_SETTINGS: dict[str, Any] = {
    "general": {
        "applicationName": "SKYBUDGET",
        "currency": "INR",
        "dateFormat": "DD/MM/YYYY",
        "timeZone": "Asia/Kolkata",
        "defaultDashboardDateRange": "all",
        "defaultCalendarView": "month",
    },
    "travelPreferences": {
        "defaultAirline": "Air_India",
        "defaultTravelClass": "Economy",
        "defaultDepartureTime": "Morning",
        "defaultArrivalTime": "Afternoon",
        "defaultDuration": "3.75",
        "defaultStops": "one",
    },
    "notifications": {
        "eventReminders": True,
        "departureReminders": True,
        "budgetAlerts": True,
        "expenseAlerts": True,
    },
}

ALLOWED_DATE_FORMATS = {"DD/MM/YYYY", "YYYY-MM-DD", "MM/DD/YYYY"}
ALLOWED_TIME_ZONES = {"Asia/Kolkata", "UTC"}
ALLOWED_DASHBOARD_RANGES = {"all", "next_7", "next_30", "next_90", "last_30"}
ALLOWED_CALENDAR_VIEWS = {"month", "next_month", "upcoming_window"}
ALLOWED_PREF_AIRLINES = {"Air_India", "Vistara", "Indigo", "SpiceJet", "AirAsia", "GO_FIRST"}
ALLOWED_PREF_CLASSES = {"Economy", "Business"}
ALLOWED_PREF_TIMES = {"Early_Morning", "Morning", "Afternoon", "Evening", "Night", "Late_Night"}
ALLOWED_PREF_STOPS = {"zero", "one", "two_or_more"}


def _format_inr(value: float | int) -> str:
    """Format numeric value using Indian numbering system grouping matching en-IN."""
    val = float(value or 0)
    negative = val < 0
    val = abs(val)
    rounded = round(val, 2)
    int_part = int(rounded)
    frac_part = round(rounded - int_part, 2)
    s = str(int_part)
    if len(s) > 3:
        last3 = s[-3:]
        rest = s[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        formatted = ",".join(groups) + "," + last3
    else:
        formatted = s
    if frac_part > 0:
        frac_str = f"{frac_part:.2f}"[1:].rstrip("0")
        if frac_str != ".":
            formatted += frac_str
    return f"-{formatted}" if negative else formatted


def merge_with_default_settings(raw: Any) -> dict[str, Any]:
    obj = raw if isinstance(raw, dict) else {}
    g = obj.get("general") if isinstance(obj.get("general"), dict) else {}
    t = obj.get("travelPreferences") if isinstance(obj.get("travelPreferences"), dict) else {}
    n = obj.get("notifications") if isinstance(obj.get("notifications"), dict) else {}

    app_name = g.get("applicationName")
    clean_app_name = (
        app_name.strip()[:80]
        if isinstance(app_name, str) and len(app_name.strip()) >= 2
        else DEFAULT_APP_SETTINGS["general"]["applicationName"]
    )

    try:
        dur_num = float(t.get("defaultDuration"))
        clean_dur = (
            str(int(dur_num) if dur_num.is_integer() else dur_num)
            if 0 < dur_num <= 48
            else DEFAULT_APP_SETTINGS["travelPreferences"]["defaultDuration"]
        )
    except (TypeError, ValueError):
        clean_dur = DEFAULT_APP_SETTINGS["travelPreferences"]["defaultDuration"]

    return {
        "general": {
            "applicationName": clean_app_name,
            "currency": "INR",
            "dateFormat": (
                g.get("dateFormat")
                if g.get("dateFormat") in ALLOWED_DATE_FORMATS
                else DEFAULT_APP_SETTINGS["general"]["dateFormat"]
            ),
            "timeZone": (
                g.get("timeZone")
                if g.get("timeZone") in ALLOWED_TIME_ZONES
                else DEFAULT_APP_SETTINGS["general"]["timeZone"]
            ),
            "defaultDashboardDateRange": (
                g.get("defaultDashboardDateRange")
                if g.get("defaultDashboardDateRange") in ALLOWED_DASHBOARD_RANGES
                else DEFAULT_APP_SETTINGS["general"]["defaultDashboardDateRange"]
            ),
            "defaultCalendarView": (
                g.get("defaultCalendarView")
                if g.get("defaultCalendarView") in ALLOWED_CALENDAR_VIEWS
                else DEFAULT_APP_SETTINGS["general"]["defaultCalendarView"]
            ),
        },
        "travelPreferences": {
            "defaultAirline": (
                t.get("defaultAirline")
                if t.get("defaultAirline") in ALLOWED_PREF_AIRLINES
                else DEFAULT_APP_SETTINGS["travelPreferences"]["defaultAirline"]
            ),
            "defaultTravelClass": (
                t.get("defaultTravelClass")
                if t.get("defaultTravelClass") in ALLOWED_PREF_CLASSES
                else DEFAULT_APP_SETTINGS["travelPreferences"]["defaultTravelClass"]
            ),
            "defaultDepartureTime": (
                t.get("defaultDepartureTime")
                if t.get("defaultDepartureTime") in ALLOWED_PREF_TIMES
                else DEFAULT_APP_SETTINGS["travelPreferences"]["defaultDepartureTime"]
            ),
            "defaultArrivalTime": (
                t.get("defaultArrivalTime")
                if t.get("defaultArrivalTime") in ALLOWED_PREF_TIMES
                else DEFAULT_APP_SETTINGS["travelPreferences"]["defaultArrivalTime"]
            ),
            "defaultDuration": clean_dur,
            "defaultStops": (
                t.get("defaultStops")
                if t.get("defaultStops") in ALLOWED_PREF_STOPS
                else DEFAULT_APP_SETTINGS["travelPreferences"]["defaultStops"]
            ),
        },
        "notifications": {
            "eventReminders": (
                n["eventReminders"]
                if isinstance(n.get("eventReminders"), bool)
                else DEFAULT_APP_SETTINGS["notifications"]["eventReminders"]
            ),
            "departureReminders": (
                n["departureReminders"]
                if isinstance(n.get("departureReminders"), bool)
                else DEFAULT_APP_SETTINGS["notifications"]["departureReminders"]
            ),
            "budgetAlerts": (
                n["budgetAlerts"]
                if isinstance(n.get("budgetAlerts"), bool)
                else DEFAULT_APP_SETTINGS["notifications"]["budgetAlerts"]
            ),
            "expenseAlerts": (
                n["expenseAlerts"]
                if isinstance(n.get("expenseAlerts"), bool)
                else DEFAULT_APP_SETTINGS["notifications"]["expenseAlerts"]
            ),
        },
    }


def validate_settings_update_payload(body: dict[str, Any], existing: dict[str, Any]) -> dict[str, Any]:
    g = body.get("general") if isinstance(body.get("general"), dict) else {}
    t = body.get("travelPreferences") if isinstance(body.get("travelPreferences"), dict) else {}
    n = body.get("notifications") if isinstance(body.get("notifications"), dict) else {}

    if "applicationName" in g:
        raw_name = g.get("applicationName")
        if not isinstance(raw_name, str) or not raw_name.strip():
            raise HTTPException(status_code=422, detail="applicationName is required.")
        app_name = raw_name.strip()[:80]
        if len(app_name) < 2:
            raise HTTPException(status_code=422, detail="Application Name must be at least 2 characters.")
    else:
        app_name = existing["general"]["applicationName"]

    if "currency" in g:
        cur = str(g.get("currency") or "").strip().upper()[:10]
        if cur != "INR":
            raise HTTPException(status_code=422, detail="Currency must remain INR (₹) across SKYBUDGET.")

    date_format = str(g.get("dateFormat", existing["general"]["dateFormat"])).strip()
    if date_format not in ALLOWED_DATE_FORMATS:
        raise HTTPException(status_code=422, detail="Invalid dateFormat value.")

    time_zone = str(g.get("timeZone", existing["general"]["timeZone"])).strip()
    if time_zone not in ALLOWED_TIME_ZONES:
        raise HTTPException(status_code=422, detail="Invalid timeZone value.")

    default_range = str(
        g.get("defaultDashboardDateRange", existing["general"]["defaultDashboardDateRange"])
    ).strip()
    if default_range not in ALLOWED_DASHBOARD_RANGES:
        raise HTTPException(status_code=422, detail="Invalid defaultDashboardDateRange value.")

    default_cal = str(g.get("defaultCalendarView", existing["general"]["defaultCalendarView"])).strip()
    if default_cal not in ALLOWED_CALENDAR_VIEWS:
        raise HTTPException(status_code=422, detail="Invalid defaultCalendarView value.")

    default_airline = str(
        t.get("defaultAirline", existing["travelPreferences"]["defaultAirline"])
    ).strip()
    if default_airline not in ALLOWED_PREF_AIRLINES:
        raise HTTPException(status_code=422, detail="Invalid defaultAirline value.")

    default_class = str(
        t.get("defaultTravelClass", existing["travelPreferences"]["defaultTravelClass"])
    ).strip()
    if default_class not in ALLOWED_PREF_CLASSES:
        raise HTTPException(status_code=422, detail="Invalid defaultTravelClass value.")

    default_dep_time = str(
        t.get("defaultDepartureTime", existing["travelPreferences"]["defaultDepartureTime"])
    ).strip()
    if default_dep_time not in ALLOWED_PREF_TIMES:
        raise HTTPException(status_code=422, detail="Invalid defaultDepartureTime value.")

    default_arr_time = str(
        t.get("defaultArrivalTime", existing["travelPreferences"]["defaultArrivalTime"])
    ).strip()
    if default_arr_time not in ALLOWED_PREF_TIMES:
        raise HTTPException(status_code=422, detail="Invalid defaultArrivalTime value.")

    dur_raw = t.get("defaultDuration", existing["travelPreferences"]["defaultDuration"])
    try:
        dur_num = float(dur_raw)
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=422, detail="Default duration must be greater than 0 and at most 48 hours."
        ) from exc
    if dur_num <= 0 or dur_num > 48:
        raise HTTPException(
            status_code=422, detail="Default duration must be greater than 0 and at most 48 hours."
        )
    default_duration = str(int(dur_num) if dur_num.is_integer() else dur_num)

    default_stops = str(t.get("defaultStops", existing["travelPreferences"]["defaultStops"])).strip()
    if default_stops not in ALLOWED_PREF_STOPS:
        raise HTTPException(status_code=422, detail="Invalid defaultStops value.")

    def parse_toggle(val: Any, current: bool, field: str) -> bool:
        if val is None:
            return current
        if not isinstance(val, bool):
            raise HTTPException(status_code=422, detail=f"{field} must be a boolean.")
        return val

    return {
        "general": {
            "applicationName": app_name,
            "currency": "INR",
            "dateFormat": date_format,
            "timeZone": time_zone,
            "defaultDashboardDateRange": default_range,
            "defaultCalendarView": default_cal,
        },
        "travelPreferences": {
            "defaultAirline": default_airline,
            "defaultTravelClass": default_class,
            "defaultDepartureTime": default_dep_time,
            "defaultArrivalTime": default_arr_time,
            "defaultDuration": default_duration,
            "defaultStops": default_stops,
        },
        "notifications": {
            "eventReminders": parse_toggle(
                n.get("eventReminders") if "eventReminders" in n else None,
                existing["notifications"]["eventReminders"],
                "eventReminders",
            ),
            "departureReminders": parse_toggle(
                n.get("departureReminders") if "departureReminders" in n else None,
                existing["notifications"]["departureReminders"],
                "departureReminders",
            ),
            "budgetAlerts": parse_toggle(
                n.get("budgetAlerts") if "budgetAlerts" in n else None,
                existing["notifications"]["budgetAlerts"],
                "budgetAlerts",
            ),
            "expenseAlerts": parse_toggle(
                n.get("expenseAlerts") if "expenseAlerts" in n else None,
                existing["notifications"]["expenseAlerts"],
                "expenseAlerts",
            ),
        },
    }


def load_app_settings(db: Session) -> tuple[dict[str, Any], str | None]:
    row = db.get(AppSetting, "default")
    if row is None:
        return deepcopy(DEFAULT_APP_SETTINGS), None
    try:
        parsed = json.loads(row.settings_json or "{}")
        updated_str = row.updated_at.isoformat() if row.updated_at else None
        return merge_with_default_settings(parsed), updated_str
    except ValueError:
        return deepcopy(DEFAULT_APP_SETTINGS), None


def get_active_settings(db: Session) -> dict[str, Any]:
    settings, _ = load_app_settings(db)
    return settings


def get_safe_data_management_overview(db: Session) -> dict[str, Any]:
    cfg = get_tidb_settings()
    row = db.execute(
        select(
            select(func.count()).select_from(Passenger).scalar_subquery().label("passengers"),
            select(func.count()).select_from(Event).scalar_subquery().label("events"),
            select(func.count()).select_from(Budget).scalar_subquery().label("budgets"),
            select(func.count()).select_from(Expense).scalar_subquery().label("expenses"),
            select(func.count())
            .select_from(Notification)
            .where(Notification.is_deleted == False)  # noqa: E712
            .scalar_subquery()
            .label("notifications"),
        )
    ).one()

    return {
        "connected": True,
        "status": "connected",
        "database": cfg.database,
        "counts": {
            "passengers": int(row.passengers or 0),
            "events": int(row.events or 0),
            "budgets": int(row.budgets or 0),
            "expenses": int(row.expenses or 0),
            "notifications": int(row.notifications or 0),
        },
    }


def save_app_settings(db: Session, body: dict[str, Any]) -> dict[str, Any]:
    existing, _ = load_app_settings(db)
    validated = validate_settings_update_payload(body, existing)
    stmt = (
        mysql_insert(AppSetting)
        .values(setting_key="default", settings_json=json.dumps(validated))
        .on_duplicate_key_update(settings_json=json.dumps(validated))
    )
    db.execute(stmt)
    db.commit()
    settings, updated_at = load_app_settings(db)
    return {
        "settings": settings,
        "updatedAt": updated_at,
        "dataManagement": get_safe_data_management_overview(db),
    }


def reset_app_settings(db: Session) -> dict[str, Any]:
    payload_json = json.dumps(DEFAULT_APP_SETTINGS)
    stmt = (
        mysql_insert(AppSetting)
        .values(setting_key="default", settings_json=payload_json)
        .on_duplicate_key_update(settings_json=payload_json)
    )
    db.execute(stmt)
    db.commit()
    settings, updated_at = load_app_settings(db)
    return {
        "settings": settings,
        "updatedAt": updated_at,
        "dataManagement": get_safe_data_management_overview(db),
    }


def insert_notification_safe(
    db: Session,
    *,
    category: str,
    severity: str,
    title: str,
    message: str,
    entity_type: str | None = None,
    entity_id: int | None = None,
    dedupe_key: str,
) -> bool:
    temp_code = f"TMP-{uuid4().hex[:14]}"
    stmt = (
        mysql_insert(Notification)
        .values(
            notification_code=temp_code,
            category=category,
            severity=severity,
            title=title[:200],
            message=message,
            entity_type=entity_type,
            entity_id=entity_id,
            dedupe_key=dedupe_key[:160],
        )
        .prefix_with("IGNORE")
    )
    res = db.execute(stmt)
    if res.rowcount and res.rowcount > 0 and res.lastrowid:
        code = f"NTF{int(res.lastrowid):04d}"
        db.execute(
            update(Notification)
            .where(Notification.id == int(res.lastrowid))
            .values(notification_code=code)
        )
        return True
    return False


def _today_in_timezone(tz_name: str) -> date:
    try:
        return datetime.now(ZoneInfo(tz_name or "Asia/Kolkata")).date()
    except Exception:
        return datetime.now(timezone.utc).date()


def compute_budget_financials(allocated_raw: Any, spent_raw: Any, expenses_count_raw: Any) -> dict[str, Any]:
    allocated = round(float(allocated_raw or 0), 2)
    actual_expenses = round(float(spent_raw or 0), 2)
    expenses_count = int(expenses_count_raw or 0)
    remaining_balance = round(allocated - actual_expenses, 2)
    if allocated > 0:
        utilization_pct: float | None = round((actual_expenses / allocated) * 1000) / 10
    elif actual_expenses > 0:
        utilization_pct = None
    else:
        utilization_pct = 0.0

    is_overspent = actual_expenses > allocated
    alert_level = "none"
    status = "On Track"

    if is_overspent:
        alert_level = "overspent"
        status = "Overspent"
    elif utilization_pct is not None and utilization_pct >= 90:
        alert_level = "critical_90"
        status = "Critical (90%+)"
    elif utilization_pct is not None and utilization_pct >= 75:
        alert_level = "warning_75"
        status = "Warning (75%+)"

    return {
        "allocated_amount": allocated,
        "actual_expenses": actual_expenses,
        "expenses_count": expenses_count,
        "remaining_balance": remaining_balance,
        "utilization_pct": utilization_pct,
        "is_overspent": is_overspent,
        "alert_level": alert_level,
        "status": status,
    }


def sync_rule_notifications(db: Session, settings: dict[str, Any]) -> None:
    global _last_notification_sync_ts
    prefs = settings["notifications"]
    today_d = _today_in_timezone(settings["general"]["timeZone"])
    candidates: list[dict[str, Any]] = []

    if prefs.get("eventReminders") or prefs.get("departureReminders"):
        events = db.scalars(
            select(Event).where(Event.status.notin_(["Completed", "Cancelled"]))
        ).all()
        for evt in events:
            if not evt.departure_date:
                continue
            dep_str = evt.departure_date.isoformat()
            diff_days = (evt.departure_date - today_d).days
            if diff_days == 0 and prefs.get("departureReminders"):
                candidates.append(
                    {
                        "category": "event_reminder",
                        "severity": "warning",
                        "title": f"Departure Today: {evt.event_name} ({evt.event_code})",
                        "message": f"{evt.source_city} → {evt.destination_city} is scheduled to depart today ({dep_str}).",
                        "entity_type": "event",
                        "entity_id": int(evt.id),
                        "dedupe_key": f"evt-today-{evt.id}-{dep_str}",
                    }
                )
            elif 1 <= diff_days <= 7 and prefs.get("departureReminders"):
                day_word = "day" if diff_days == 1 else "days"
                candidates.append(
                    {
                        "category": "event_reminder",
                        "severity": "info",
                        "title": f"Approaching Departure ({diff_days}d): {evt.event_name}",
                        "message": (
                            f"{evt.event_code} ({evt.source_city} → {evt.destination_city}) departs on "
                            f"{dep_str} ({diff_days} {day_word} remaining)."
                        ),
                        "entity_type": "event",
                        "entity_id": int(evt.id),
                        "dedupe_key": f"evt-approaching-{evt.id}-{dep_str}",
                    }
                )
            elif diff_days > 7 and prefs.get("eventReminders"):
                candidates.append(
                    {
                        "category": "event_reminder",
                        "severity": "info",
                        "title": f"Upcoming Event: {evt.event_name} ({evt.event_code})",
                        "message": f"Scheduled for {dep_str} ({diff_days} days away) · {evt.source_city} → {evt.destination_city}.",
                        "entity_type": "event",
                        "entity_id": int(evt.id),
                        "dedupe_key": f"evt-upcoming-{evt.id}-{dep_str}",
                    }
                )

    if prefs.get("budgetAlerts"):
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
        rows = db.execute(
            select(
                Budget,
                Event.event_code,
                Event.event_name,
                Passenger.passenger_code,
                Passenger.full_name.label("passenger_name"),
                func.coalesce(exp_subq.c.actual_expenses, 0).label("actual_expenses"),
                func.coalesce(exp_subq.c.expenses_count, 0).label("expenses_count"),
            )
            .outerjoin(Event, Event.id == Budget.event_id)
            .outerjoin(Passenger, Passenger.id == Budget.passenger_id)
            .outerjoin(exp_subq, exp_subq.c.budget_id == Budget.id)
        ).all()

        for row in rows:
            b: Budget = row[0]
            budget_code = f"BDG{int(b.id):04d}"
            fin = compute_budget_financials(b.allocated_amount, row.actual_expenses, row.expenses_count)
            alloc_key = round(fin["allocated_amount"] * 100)

            if b.budget_type == "EVENT":
                owner_label = (
                    f"{row.event_code} · {row.event_name}" if row.event_name else "Event Budget"
                )
            else:
                owner_label = (
                    f"{row.passenger_code} · {row.passenger_name}"
                    if row.passenger_name
                    else "Individual Budget"
                )

            if fin["alert_level"] == "overspent":
                exceeded_by = abs(fin["remaining_balance"])
                candidates.append(
                    {
                        "category": "budget_alert",
                        "severity": "error",
                        "title": f"Budget Overspent: {b.budget_name} ({budget_code})",
                        "message": (
                            f"{owner_label} — Expenses (₹{_format_inr(fin['actual_expenses'])}) "
                            f"exceed allocated budget (₹{_format_inr(fin['allocated_amount'])}) "
                            f"by ₹{_format_inr(exceeded_by)}."
                        ),
                        "entity_type": "budget",
                        "entity_id": int(b.id),
                        "dedupe_key": f"bdg-overspent-{b.id}-alloc-{alloc_key}",
                    }
                )
            elif fin["alert_level"] == "critical_90":
                candidates.append(
                    {
                        "category": "budget_alert",
                        "severity": "warning",
                        "title": f"Budget Critical (90%+): {b.budget_name} ({budget_code})",
                        "message": (
                            f"{owner_label} — {fin['utilization_pct']}% of "
                            f"₹{_format_inr(fin['allocated_amount'])} utilized "
                            f"(₹{_format_inr(fin['remaining_balance'])} remaining)."
                        ),
                        "entity_type": "budget",
                        "entity_id": int(b.id),
                        "dedupe_key": f"bdg-critical90-{b.id}-alloc-{alloc_key}",
                    }
                )
            elif fin["alert_level"] == "warning_75":
                candidates.append(
                    {
                        "category": "budget_alert",
                        "severity": "warning",
                        "title": f"Budget Warning (75%+): {b.budget_name} ({budget_code})",
                        "message": (
                            f"{owner_label} — {fin['utilization_pct']}% of "
                            f"₹{_format_inr(fin['allocated_amount'])} utilized "
                            f"(₹{_format_inr(fin['remaining_balance'])} remaining)."
                        ),
                        "entity_type": "budget",
                        "entity_id": int(b.id),
                        "dedupe_key": f"bdg-warning75-{b.id}-alloc-{alloc_key}",
                    }
                )

    if candidates:
        candidate_keys = [c["dedupe_key"][:160] for c in candidates]
        existing_keys = set(
            db.scalars(
                select(Notification.dedupe_key).where(Notification.dedupe_key.in_(candidate_keys))
            ).all()
        )
        missing = [c for c in candidates if c["dedupe_key"][:160] not in existing_keys]
        if missing:
            for item in missing:
                insert_notification_safe(db, **item)
            db.commit()

    _last_notification_sync_ts = time.monotonic()


def _is_allowed_by_prefs(row: Notification, prefs: dict[str, bool]) -> bool:
    cat = row.category or ""
    if cat == "budget_alert":
        return bool(prefs.get("budgetAlerts", True))
    if cat == "expense_alert":
        return bool(prefs.get("expenseAlerts", True))
    if cat == "travel_update":
        return bool(prefs.get("eventReminders", True))
    if cat == "event_reminder":
        dk = row.dedupe_key or ""
        if dk.startswith("evt-today-") or dk.startswith("evt-approaching-"):
            return bool(prefs.get("departureReminders", True))
        return bool(prefs.get("eventReminders", True))
    return True


def _format_notification(row: Notification) -> dict[str, Any]:
    return {
        "id": int(row.id),
        "notification_code": row.notification_code,
        "category": row.category,
        "severity": row.severity,
        "title": row.title,
        "message": row.message,
        "entity_type": row.entity_type,
        "entity_id": int(row.entity_id) if row.entity_id else None,
        "is_read": bool(row.is_read),
        "read_at": row.read_at.isoformat() if row.read_at else None,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def list_notifications(
    db: Session,
    *,
    category: str | None = None,
    status: str | None = None,
    sort: str | None = None,
    limit: int | None = None,
) -> dict[str, Any]:
    settings = get_active_settings(db)
    if (time.monotonic() - _last_notification_sync_ts) >= _NOTIFICATION_SYNC_COOLDOWN_SECONDS:
        sync_rule_notifications(db, settings)

    order_clauses = (
        [Notification.created_at.asc(), Notification.id.asc()]
        if sort and sort.lower() == "oldest"
        else [Notification.created_at.desc(), Notification.id.desc()]
    )
    rows = db.scalars(
        select(Notification)
        .where(Notification.is_deleted == False)  # noqa: E712
        .order_by(*order_clauses)
    ).all()

    active = [
        _format_notification(r) for r in rows if _is_allowed_by_prefs(r, settings["notifications"])
    ]

    summary = {
        "total": len(active),
        "unread": sum(1 for n in active if not n["is_read"]),
        "event_reminders": sum(1 for n in active if n["category"] == "event_reminder"),
        "budget_alerts": sum(1 for n in active if n["category"] == "budget_alert"),
        "expense_alerts": sum(1 for n in active if n["category"] == "expense_alert"),
        "status_updates": sum(1 for n in active if n["category"] == "travel_update"),
        "travel_updates": sum(
            1 for n in active if n["category"] in ("travel_update", "expense_alert")
        ),
    }

    filtered = active
    cat_clean = (category or "all").strip()
    if cat_clean and cat_clean != "all":
        filtered = [n for n in filtered if n["category"] == cat_clean]

    st_clean = (status or "all").strip().lower()
    if st_clean == "unread":
        filtered = [n for n in filtered if not n["is_read"]]
    elif st_clean == "read":
        filtered = [n for n in filtered if n["is_read"]]

    if limit is not None and limit > 0:
        filtered = filtered[:limit]

    return {
        "notifications": filtered,
        "summary": summary,
        "preferences": settings["notifications"],
    }


def mark_notification_read(db: Session, notification_id: int) -> dict[str, Any]:
    row = db.scalar(
        select(Notification).where(
            Notification.id == notification_id, Notification.is_deleted == False  # noqa: E712
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    row.is_read = True
    if row.read_at is None:
        row.read_at = datetime.utcnow()
    db.commit()
    db.refresh(row)
    return _format_notification(row)


def mark_all_notifications_read(db: Session) -> dict[str, int]:
    now_dt = datetime.utcnow()
    res = db.execute(
        update(Notification)
        .where(
            Notification.is_deleted == False,  # noqa: E712
            Notification.is_read == False,  # noqa: E712
        )
        .values(is_read=True, read_at=func.coalesce(Notification.read_at, now_dt))
    )
    db.commit()
    return {"marked_read": int(res.rowcount or 0)}


def delete_notification(db: Session, notification_id: int) -> dict[str, Any]:
    row = db.scalar(
        select(Notification).where(
            Notification.id == notification_id, Notification.is_deleted == False  # noqa: E712
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    row.is_deleted = True
    db.commit()
    return {"deleted": True, "id": notification_id}
