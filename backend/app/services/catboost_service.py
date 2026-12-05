"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import datetime, timezone
import logging
from typing import Any
import uuid
import httpx
from fastapi import HTTPException
from fastapi.responses import JSONResponse

from app.core.config import (
    get_catboost_base_url,
    UPSTREAM_HEALTH_TIMEOUT_SECONDS,
    UPSTREAM_PREDICT_TIMEOUT_SECONDS,
)
from app.schemas.fare import CatBoostFlightInput

logger = logging.getLogger("skybudget.catboost")

_prediction_history: list[dict[str, Any]] = []
MAX_PREDICTION_HISTORY = 50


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


async def request_catboost_prediction(payload: CatBoostFlightInput) -> dict[str, Any]:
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
    if isinstance(predicted_price, (int, float)):
        record = {
            "id": f"PRED-{uuid.uuid4().hex[:8]}",
            "createdAt": datetime.now(timezone.utc).isoformat(),
            **upstream_body,
            "predicted_price": float(predicted_price),
            "currency": result.get("currency", "INR"),
            "model": result.get("model", "CatBoost Regressor"),
            "model_version": str(result.get("model_version", "2.0")),
        }
        _prediction_history.insert(0, record)
        del _prediction_history[MAX_PREDICTION_HISTORY:]

    return result


def get_prediction_history() -> dict[str, Any]:
    return {
        "total": len(_prediction_history),
        "predictions": list(_prediction_history),
    }
