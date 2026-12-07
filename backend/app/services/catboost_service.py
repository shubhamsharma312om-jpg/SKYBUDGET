"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import datetime, timezone
import json
import logging
from typing import Any
import uuid
import httpx
from fastapi import HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import select

from app.core.config import (
    get_catboost_base_url,
    UPSTREAM_HEALTH_TIMEOUT_SECONDS,
    UPSTREAM_PREDICT_TIMEOUT_SECONDS,
)
from app.db.session import get_session_factory
from app.models.travel import AppSetting
from app.schemas.fare import CatBoostFlightInput

logger = logging.getLogger("skybudget.catboost")

_prediction_history: list[dict[str, Any]] = []
_history_hydrated_from_db: bool = False
MAX_PREDICTION_HISTORY = 150
PREDICTION_HISTORY_SETTING_KEY = "catboost_prediction_history"


def _hydrate_prediction_history_from_tidb(force: bool = False) -> None:
    global _history_hydrated_from_db
    if _history_hydrated_from_db and not force:
        return
    factory = get_session_factory()
    if factory is None:
        return
    try:
        with factory() as db:
            row = db.get(AppSetting, PREDICTION_HISTORY_SETTING_KEY)
            existing_ids = {str(item.get("id")) for item in _prediction_history if item.get("id")}
            if row and row.settings_json:
                parsed = json.loads(row.settings_json)
                if isinstance(parsed, list):
                    for item in parsed:
                        if (
                            isinstance(item, dict)
                            and isinstance(item.get("predicted_price"), (int, float))
                            and str(item.get("id")) not in existing_ids
                        ):
                            _prediction_history.append(item)
                            existing_ids.add(str(item.get("id")))

            # Also include genuine CatBoost predictions stored in saved Event Planner metadata
            meta_rows = db.scalars(
                select(AppSetting).where(AppSetting.setting_key.like("event_plan_meta_%"))
            ).all()
            for mrow in meta_rows:
                if not mrow.settings_json:
                    continue
                try:
                    meta_obj = json.loads(mrow.settings_json)
                except Exception:
                    continue
                pred_ctx = (
                    meta_obj.get("prediction_context")
                    if isinstance(meta_obj, dict)
                    else None
                )
                if not isinstance(pred_ctx, dict):
                    continue
                price = pred_ctx.get("predicted_price")
                source_city = pred_ctx.get("source_city")
                destination_city = pred_ctx.get("destination_city")
                if not (isinstance(price, (int, float)) and source_city and destination_city):
                    continue
                rec_id = f"EVT-{mrow.setting_key.replace('event_plan_meta_', '')}"
                if rec_id in existing_ids:
                    continue
                _prediction_history.append(
                    {
                        "id": rec_id,
                        "createdAt": str(
                            pred_ctx.get("prediction_timestamp")
                            or (mrow.updated_at.isoformat() if mrow.updated_at else datetime.now(timezone.utc).isoformat())
                        ),
                        "airline": pred_ctx.get("airline") or "Air_India",
                        "flight": pred_ctx.get("flight_number") or pred_ctx.get("flight") or "AI-505",
                        "source_city": source_city,
                        "departure_time": pred_ctx.get("departure_time") or "Morning",
                        "stops": pred_ctx.get("stops") or "one",
                        "arrival_time": pred_ctx.get("arrival_time") or "Afternoon",
                        "destination_city": destination_city,
                        "class": pred_ctx.get("travel_class") or pred_ctx.get("class") or "Economy",
                        "duration": float(pred_ctx.get("duration") or 3.75),
                        "days_left": int(pred_ctx.get("days_left") or 15),
                        "departure_date": pred_ctx.get("departure_date"),
                        "booking_date": pred_ctx.get("booking_date"),
                        "predicted_price": float(price),
                        "currency": pred_ctx.get("currency") or "INR",
                        "model": pred_ctx.get("model_name") or "CatBoost Regressor",
                        "model_version": str(pred_ctx.get("model_version") or "2.0"),
                        "prediction_origin": "saved_event_prediction",
                    }
                )
                existing_ids.add(rec_id)

            _prediction_history.sort(
                key=lambda x: str(x.get("createdAt") or ""),
                reverse=True,
            )
            del _prediction_history[MAX_PREDICTION_HISTORY:]
            _history_hydrated_from_db = True
    except Exception as exc:
        logger.debug("Non-fatal: could not hydrate prediction history from TiDB: %s", exc)


def _persist_prediction_history_to_tidb() -> None:
    factory = get_session_factory()
    if factory is None:
        return
    try:
        with factory() as db:
            serialized = json.dumps(_prediction_history[:MAX_PREDICTION_HISTORY], default=str)
            row = db.get(AppSetting, PREDICTION_HISTORY_SETTING_KEY)
            if row is None:
                db.add(
                    AppSetting(
                        setting_key=PREDICTION_HISTORY_SETTING_KEY,
                        settings_json=serialized,
                    )
                )
            else:
                row.settings_json = serialized
            db.commit()
    except Exception as exc:
        logger.debug("Non-fatal: could not persist prediction history to TiDB: %s", exc)


def _safe_parse_json(response: httpx.Response, context: str) -> dict[str, Any]:
    try:
        data = response.json()
    except ValueError as exc:
        logger.error("Malformed JSON from CatBoost %s (status %s)", context, response.status_code)
        raise HTTPException(
            status_code=502,
            detail=f"Malformed JSON response received from CatBoost {context} endpoint.",
        ) from exc
    if not isinstance(data, dict):
        raise HTTPException(
            status_code=502,
            detail=f"Unexpected response format from CatBoost {context} endpoint.",
        )
    return data


async def fetch_catboost_health() -> JSONResponse | dict[str, Any]:
    base_url = get_catboost_base_url()
    url = f"{base_url}/health"
    try:
        async with httpx.AsyncClient(timeout=UPSTREAM_HEALTH_TIMEOUT_SECONDS) as client:
            response = await client.get(url, headers={"Accept": "application/json"})
    except httpx.TimeoutException:
        logger.warning("CatBoost health check timed out after %ss", UPSTREAM_HEALTH_TIMEOUT_SECONDS)
        msg = "CatBoost health check timed out. The Render service may be waking up from a cold start."
        return JSONResponse(
            status_code=504,
            content={
                "backend_status": "ok",
                "status": "unavailable",
                "connected": False,
                "model_loaded": False,
                "error": msg,
                "detail": msg,
            },
        )
    except httpx.RequestError as exc:
        logger.error("CatBoost health check connection error: %s", exc)
        msg = "Unable to reach the deployed CatBoost model service."
        return JSONResponse(
            status_code=503,
            content={
                "backend_status": "ok",
                "status": "unavailable",
                "connected": False,
                "model_loaded": False,
                "error": msg,
                "detail": msg,
            },
        )

    if response.status_code != 200:
        logger.error("CatBoost health returned HTTP %s", response.status_code)
        msg = f"Upstream health endpoint returned HTTP {response.status_code}."
        return JSONResponse(
            status_code=502 if response.status_code >= 500 else response.status_code,
            content={
                "backend_status": "ok",
                "status": "unavailable",
                "connected": False,
                "model_loaded": False,
                "error": msg,
                "detail": msg,
            },
        )

    try:
        upstream = _safe_parse_json(response, "health")
    except HTTPException as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "backend_status": "ok",
                "status": "unavailable",
                "connected": False,
                "model_loaded": False,
                "error": exc.detail,
                "detail": exc.detail,
            },
        )

    is_healthy = upstream.get("status") == "healthy" and upstream.get("model_loaded") is True

    if not is_healthy:
        msg = "CatBoost API responded, but the model is not loaded or healthy."
        return JSONResponse(
            status_code=503,
            content={
                "backend_status": "ok",
                "status": "unavailable",
                "connected": False,
                "model_loaded": bool(upstream.get("model_loaded")),
                "model_name": upstream.get("model_name"),
                "model_version": upstream.get("model_version"),
                "upstream": upstream,
                "error": msg,
                "detail": msg,
            },
        )

    return {
        "backend_status": "ok",
        "status": "healthy",
        "connected": True,
        "model_loaded": True,
        "model_name": upstream.get("model_name"),
        "model_version": upstream.get("model_version"),
        "upstream": upstream,
    }


async def fetch_catboost_model_info() -> dict[str, Any]:
    base_url = get_catboost_base_url()
    url = f"{base_url}/model-info"
    try:
        async with httpx.AsyncClient(timeout=UPSTREAM_HEALTH_TIMEOUT_SECONDS) as client:
            response = await client.get(url, headers={"Accept": "application/json"})
    except httpx.TimeoutException as exc:
        logger.warning("CatBoost model-info timed out")
        raise HTTPException(
            status_code=504,
            detail="Model metadata request timed out while the Render service was waking up.",
        ) from exc
    except httpx.RequestError as exc:
        logger.error("CatBoost model-info connection error: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Unable to reach the CatBoost model-info service.",
        ) from exc

    if response.status_code != 200:
        logger.error("CatBoost model-info returned HTTP %s", response.status_code)
        raise HTTPException(
            status_code=502 if response.status_code >= 500 else response.status_code,
            detail=f"CatBoost model-info returned HTTP {response.status_code}.",
        )

    return _safe_parse_json(response, "model-info")


async def request_catboost_prediction(
    payload: CatBoostFlightInput,
    *,
    record_history: bool = True,
    departure_date: str | None = None,
    booking_date: str | None = None,
    prediction_origin: str = "primary",
) -> dict[str, Any]:
    base_url = get_catboost_base_url()
    url = f"{base_url}/predict"
    upstream_body = payload.model_dump(by_alias=True)

    try:
        async with httpx.AsyncClient(timeout=UPSTREAM_PREDICT_TIMEOUT_SECONDS) as client:
            response = await client.post(
                url,
                json=upstream_body,
                headers={"Content-Type": "application/json", "Accept": "application/json"},
            )
    except httpx.TimeoutException as exc:
        logger.warning("CatBoost predict timed out")
        raise HTTPException(
            status_code=504,
            detail="CatBoost prediction timed out. The Render service may be waking up from a cold start—please retry.",
        ) from exc
    except httpx.RequestError as exc:
        logger.error("CatBoost predict connection error: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="Unable to reach the deployed CatBoost prediction service.",
        ) from exc

    if response.status_code != 200:
        detail = f"CatBoost prediction endpoint returned HTTP {response.status_code}."
        try:
            err_body = response.json()
            if isinstance(err_body, dict) and err_body.get("detail"):
                detail = str(err_body["detail"])
            elif isinstance(err_body, dict) and err_body.get("error"):
                detail = str(err_body["error"])
        except ValueError:
            pass
        logger.error("CatBoost predict failed (%s): %s", response.status_code, detail)
        raise HTTPException(
            status_code=response.status_code if response.status_code in (400, 422) else 502,
            detail=detail,
        )

    result = _safe_parse_json(response, "predict")
    predicted_price = result.get("predicted_price")
    if record_history and isinstance(predicted_price, (int, float)):
        _hydrate_prediction_history_from_tidb()
        pred_id = f"PRED-{uuid.uuid4().hex[:8]}"
        created_at_iso = datetime.now(timezone.utc).isoformat()
        record = {
            "id": pred_id,
            "createdAt": created_at_iso,
            **upstream_body,
            "departure_date": departure_date,
            "booking_date": booking_date,
            "predicted_price": float(predicted_price),
            "currency": result.get("currency", "INR"),
            "model": result.get("model", "CatBoost Regressor"),
            "model_version": str(result.get("model_version", "2.0")),
            "prediction_origin": prediction_origin,
        }
        _prediction_history.insert(0, record)
        del _prediction_history[MAX_PREDICTION_HISTORY:]
        _persist_prediction_history_to_tidb()
        result["prediction_id"] = pred_id
        result["predicted_at"] = created_at_iso

    return result


def _reload_prediction_history_from_tidb() -> None:
    global _history_hydrated_from_db
    _history_hydrated_from_db = False
    _hydrate_prediction_history_from_tidb()


def lookup_verified_prediction(prediction_id: str | None) -> dict[str, Any] | None:
    if not prediction_id:
        return None
    target_id = str(prediction_id).strip()
    if not target_id:
        return None
    _hydrate_prediction_history_from_tidb()
    for item in _prediction_history:
        if str(item.get("id") or "") == target_id:
            return item
    # Re-hydrate from TiDB once in case another worker recorded this prediction
    _reload_prediction_history_from_tidb()
    for item in _prediction_history:
        if str(item.get("id") or "") == target_id:
            return item
    return None


def _norm_str(val: Any) -> str:
    return str(val or "").strip().lower()


def verify_prediction_integrity(
    *,
    prediction_id: str | None,
    source_city: str,
    destination_city: str,
    departure_date: str | None,
    airline: str | None,
    flight_number: str | None,
    travel_class: str | None,
    departure_time: str | None,
    arrival_time: str | None,
    stops: str | None,
    duration_hours: float | None,
    claimed_price: float | None,
    context_label: str = "request",
) -> dict[str, Any]:
    record = lookup_verified_prediction(prediction_id)
    if record is None:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Invalid or unknown CatBoost prediction reference for this {context_label}. "
                "Please generate a fresh airfare prediction before saving."
            ),
        )

    def _check_text(field_name: str, expected: Any, actual: Any) -> None:
        if actual is None or _norm_str(actual) == "":
            raise HTTPException(
                status_code=422,
                detail=f"Flight field '{field_name}' is required to validate the CatBoost prediction.",
            )
        if _norm_str(expected) != _norm_str(actual):
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Flight field '{field_name}' ('{actual}') does not match the recorded CatBoost prediction ('{expected}'). "
                    "Generate a fresh prediction for modified flight details."
                ),
            )

    _check_text("source_city", record.get("source_city"), source_city)
    _check_text("destination_city", record.get("destination_city"), destination_city)
    _check_text("airline", record.get("airline"), airline)
    _check_text("flight", record.get("flight"), flight_number)
    _check_text("departure_time", record.get("departure_time"), departure_time)
    _check_text("arrival_time", record.get("arrival_time"), arrival_time)
    _check_text("class", record.get("class"), travel_class)
    _check_text("stops", record.get("stops"), stops)

    recorded_dep = str(record.get("departure_date") or "").strip()[:10]
    actual_dep = str(departure_date or "").strip()[:10]
    if recorded_dep:
        if not actual_dep or recorded_dep != actual_dep:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Departure date ('{actual_dep or 'missing'}') does not match the recorded CatBoost prediction ('{recorded_dep}'). "
                    "Generate a fresh prediction for modified dates."
                ),
            )

    recorded_duration = round(float(record.get("duration") or 0), 2)
    if duration_hours is None or abs(round(float(duration_hours), 2) - recorded_duration) > 0.02:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Flight duration ({duration_hours}) does not match the recorded CatBoost prediction ({recorded_duration} hrs)."
            ),
        )

    recorded_price = round(float(record.get("predicted_price") or 0), 2)
    if claimed_price is None or abs(round(float(claimed_price), 2) - recorded_price) > 0.05:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Submitted airfare ({claimed_price}) does not match the verified CatBoost prediction (₹{recorded_price:.2f})."
            ),
        )

    return record


def get_prediction_history() -> dict[str, Any]:
    _hydrate_prediction_history_from_tidb()
    return {
        "total": len(_prediction_history),
        "predictions": list(_prediction_history),
    }
