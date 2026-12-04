"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import requests
import os

app = FastAPI(
    title="SKYBUDGET FastAPI Backend",
    description="Intelligent Airfare Estimation & Event Travel Management API powered by CatBoost",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CATBOOST_API_BASE_URL = os.getenv("CATBOOST_ML_API_BASE_URL", "https://air-fare-predictor-catboost-7000.onrender.com")

class CatBoostPredictionRequest(BaseModel):
    airline: str = Field(..., description="e.g. Vistara, Air_India, Indigo")
    flight: str = Field(..., description="e.g. UK-955")
    source_city: str = Field(..., description="e.g. Delhi, Mumbai")
    departure_time: str = Field(..., description="e.g. Morning, Evening")
    stops: str = Field(..., description="zero, one, two_or_more")
    arrival_time: str = Field(..., description="e.g. Night, Afternoon")
    destination_city: str = Field(..., description="e.g. Bangalore, Hyderabad")
    class_type: str = Field(..., alias="class", description="Economy or Business")
    duration: float = Field(..., description="Flight duration in hours")
    days_left: int = Field(..., description="Days remaining before departure")

    class Config:
        populate_by_name = True

@app.get("/")
def read_root():
    return {
        "app": "SKYBUDGET API with CatBoost",
        "status": "healthy",
        "catboostApiUrl": CATBOOST_API_BASE_URL
    }

@app.get("/health")
def health_check():
    return {"status": "ok", "backend": "active"}

@app.get("/api/fare/health")
def fare_health():
    try:
        resp = requests.get(f"{CATBOOST_API_BASE_URL}/health", timeout=10)
        if resp.status_code == 200:
            return {"status": "connected", "upstream": resp.json()}
        else:
            return {"status": "degraded", "statusCode": resp.status_code}
    except Exception as e:
        return {"status": "unavailable", "error": str(e)}

@app.get("/api/fare/model-info")
def fare_model_info():
    try:
        resp = requests.get(f"{CATBOOST_API_BASE_URL}/model-info", timeout=10)
        if resp.status_code == 200:
            return resp.json()
        else:
            raise HTTPException(status_code=resp.status_code, detail="Failed to fetch model info from CatBoost upstream")
    except requests.Timeout:
        raise HTTPException(status_code=504, detail="CatBoost model upstream timed out (Render cold start)")
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"CatBoost model upstream unavailable: {str(e)}")

@app.post("/api/fare/predict")
def fare_predict(payload: CatBoostPredictionRequest):
    # Prepare payload for CatBoost upstream API (supporting both 'class' and 'class_type')
    req_dict = payload.model_dump(by_alias=True)
    try:
        resp = requests.post(
            f"{CATBOOST_API_BASE_URL}/predict",
            json=req_dict,
            timeout=20
        )
        if resp.status_code == 200:
            return resp.json()
        else:
            raise HTTPException(status_code=resp.status_code, detail=f"CatBoost API error: {resp.text}")
    except requests.Timeout:
        raise HTTPException(status_code=504, detail="CatBoost prediction request timed out. The model service may be waking up from cold start.")
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Unable to connect to CatBoost model service: {str(e)}")
