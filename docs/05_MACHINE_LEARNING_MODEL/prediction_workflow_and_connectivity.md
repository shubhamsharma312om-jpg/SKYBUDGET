# Prediction Workflow, Caching & Service Connectivity

Verified from `src/services/predictionService.js`, `src/shared/hooks/useAutoCatBoostPrediction.js`, and `backend/app/services/catboost_service.py`.

---

## 1. End-to-End Prediction Flow

```text
React Component (FareEstimatorPage / EventPlanningPage / BookingFlowPage / MultiCityJourneyPlannerPage)
   │  Passes 10-feature payload + options { recordHistory, departureDate, bookingDate, origin, useCache }
   ▼
predictionService.js : predictAirfare()
   │  1. Builds canonical 10-field cache key (buildCatBoostCanonicalKey)
   │  2. If !recordHistory && useCache && cached -> instant return (0 API calls)
   │  3. Deduplicates concurrent identical requests (inFlightPredictionPromises)
   │  4. Acquires semaphore slot (MAX_CONCURRENT_PREDICTIONS = 2)
   ▼
apiClient.js (POST /api/fare/predict?... , 48s timeout, auto-retries 1 transient failure)
   ▼
server.ts Express Proxy (52s timeout) -> FastAPI /api/fare/predict (CatBoostFlightInput Pydantic validation)
   ▼
catboost_service.py : request_catboost_prediction()
   │  HTTPX AsyncClient POST -> https://air-fare-predictor-catboost-7000.onrender.com/predict (45s timeout)
   ▼
Upstream CatBoost Response {"predicted_price": 6428.5, ...}
   │  If record_history == True:
   │    - Generates prediction_id = "PRED-<8hex>" + UTC createdAt
   │    - Prepends to _prediction_history (capped at 150)
   │    - Persists JSON array into TiDB app_settings ('catboost_prediction_history')
   ▼
Returns enriched JSON -> predictionService caches non-history lookup -> UI displays ₹ Fare
```

---

## 2. Caching, Concurrency & Deduplication Mechanisms

1. **Canonical 10-Feature Cache (`predictionResultCache`):**  
   `buildCatBoostCanonicalKey(flightData)` joins all 10 normalized values with `|` (`duration` formatted `.toFixed(2)`). When exploring alternative dates, comparing airlines, or estimating multi-city legs (`record_history=false`), identical 10-feature combinations never hit Render twice in the same browser session.
2. **In-Flight Promise Deduplication (`inFlightPredictionPromises`):**  
   Prevents React StrictMode double-mounts or rapid clicks from firing duplicate parallel HTTP requests for the exact same flight tuple.
3. **2-Slot Concurrency Limiter (`MAX_CONCURRENT_PREDICTIONS = 2`):**  
   Queues bulk comparisons (like 6-airline comparison or ±3-day Alternative Date Finder) into pairs (`2` in flight at a time) so free-tier Render workers are never overwhelmed into `503/504`.
4. **Health Check Caching & Retry (`checkCatBoostHealth`):**  
   Caches healthy responses for `60 seconds` in `dataCacheService.js`; retries transient errors (`0`, `502`, `503`, `504`) up to `2` times with `2500ms` delay (`1200ms` in multi-city mode).
5. **Reactive Hook (`useAutoCatBoostPrediction.js`):**  
   Automates debounced prediction triggering inside `EventPlanningPage.jsx` and `BookingFlowPage.jsx` whenever validated flight inputs change, returning `prediction`, `predicting`, `error`, and cancellation safety.

---

## 3. Prediction Integrity Enforcement (`verify_prediction_integrity`)

When a user books a flight (`POST /api/bookings` or `POST /api/bookings/unpaid-with-event`) with `fare_source_type="CATBOOST_PREDICTED"`:
- FastAPI extracts `prediction_id` (`PRED-xxxxxxxx`) and looks it up in `_prediction_history` (re-hydrating from TiDB if needed for multi-worker consistency).
- It verifies every single parameter matches (`source_city`, `destination_city`, `airline`, `flight`, `departure_time`, `arrival_time`, `class`, `stops`, `departure_date`, `duration` within `0.02`h, and `claimed_price` within `₹0.05`).
- Any client-side price manipulation raises **`HTTP 422`** (`"Submitted airfare does not match the verified CatBoost prediction"`).
