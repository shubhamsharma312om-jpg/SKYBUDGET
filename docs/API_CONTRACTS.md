# SKYBUDGET: API Contracts

## Backend FastAPI Interface Contracts

### 1. Airfare Prediction API
- **Endpoint:** `POST /api/v1/predict-fare`
- **Request Payload:**
  ```json
  {
    "origin": "DEL",
    "destination": "BOM",
    "date": "2026-06-15",
    "class_type": "economy"
  }
  ```
- **Response Payload:**
  ```json
  {
    "origin": "DEL",
    "destination": "BOM",
    "date": "2026-06-15",
    "estimatedPrice": 6500,
    "confidenceScore": 0.94,
    "priceRangeLow": 5900,
    "priceRangeHigh": 7300,
    "modelUsed": "CatBoost-Aviation-v2.1"
  }
  ```

### 2. Events API
- **Endpoints:** `GET /api/v1/events`, `POST /api/v1/events`
- **Data Model:** Name, Location, Origin, Destination, Date, TravellersCount, EstimatedBudget, Status.
