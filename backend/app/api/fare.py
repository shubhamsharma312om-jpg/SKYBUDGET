"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import APIRouter

from app.schemas.fare import CatBoostFlightInput
from app.services.catboost_service import (
    fetch_catboost_health,
    fetch_catboost_model_info,
    get_prediction_history,
    request_catboost_prediction,
)

router = APIRouter(prefix="/api/fare", tags=["CatBoost Airfare Estimator"])


@router.get("/health")
async def get_fare_health():
    return await fetch_catboost_health()


@router.get("/model-info")
async def get_fare_model_info():
    return await fetch_catboost_model_info()


@router.post("/predict")
async def predict_fare(
    payload: CatBoostFlightInput,
    record_history: bool = True,
    departure_date: str | None = None,
    booking_date: str | None = None,
    origin: str = "primary",
):
    return await request_catboost_prediction(
        payload,
        record_history=record_history,
        departure_date=departure_date,
        booking_date=booking_date,
        prediction_origin=origin,
    )


@router.get("/history")
async def get_fare_history():
    return get_prediction_history()
