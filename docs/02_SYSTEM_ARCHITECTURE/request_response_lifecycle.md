# Request–Response Lifecycle (End-to-End Runtime Trace)

## Full Execution Trace Across SKYBUDGET

Below is the actual implemented 13-stage runtime lifecycle verified across `src/modules/`, `src/services/apiClient.js`, `server.ts`, `backend/app/main.py`, `backend/app/services/`, and TiDB/CatBoost:

```text
1. User Action (Click / Submit / Navigation in Browser)
       ↓
2. React Page / Component (`src/modules/.../*.jsx`)
       ↓  (Runs client-side validation & sets loading/submitting state)
3. Frontend Service Module (`src/services/*.js`)
       ↓  (Checks SWR `dataCacheService` / canonical prediction cache; builds JSON)
4. `apiClient(endpoint, options)` (`src/services/apiClient.js`)
       ↓  (Attaches `AbortController` 48s timer + JSON headers -> `fetch('/api/...')`)
5. Express `/api` Reverse Proxy (`server.ts`)
       ↓  (Forwards raw HTTP request -> `http://127.0.0.1:8001/api/...` with 52s timeout)
6. FastAPI Router (`backend/app/api/*.py`)
       ↓  (Matches URL path, resolves `Depends(get_db)` session from TiDB pool)
7. Pydantic Schema Validation (`backend/app/schemas/*.py`)
       ↓  (Enforces types, Literal enums, date order, INR bounds; else raises 422)
8. Backend Business Logic Service (`backend/app/services/*.py`)
       ↓  (Verifies CatBoost price integrity / idempotency / math / FKs)
9. Downstream Execution:
   ├─► 9A. TiDB Cloud Serverless (`SQLAlchemy + PyMySQL + TLS CERT_REQUIRED`)
   ├─► 9B. External CatBoost 7000 API (`httpx.AsyncClient` 45s timeout)
   └─► 9C. External Razorpay API (`httpx.Client` + HMAC-SHA256 verification)
       ↓
10. FastAPI Serialization & Cleanup (`db.commit()` / `db.rollback()`, `db.close()` in `finally`)
       ↓
11. HTTP JSON Response -> Express Proxy -> Browser `apiClient.js`
       ↓  (Parses JSON; throws descriptive `.status` Error if `!response.ok`)
12. Cache Update & Cross-Module Synchronization (`invalidateCache(...)`, `emitNotificationsUpdated()`)
       ↓
13. React State Update & Re-Render (Tables, KPI Cards, Charts, PDFs, or Banners)
```

---

## Concrete Code-Level Trace Example: Booking Creation After Prediction

To make this concrete for technical judges, here is what happens when a user predicts a fare on `/fare-estimator` and confirms an unpaid proposal on `/booking`:

1. **Prediction Trace:**
   - User clicks `"Predict Airfare"` in `FareEstimatorPage.jsx`.
   - `fareEstimatorDefaults.js` validates cities (`source_city != destination_city`), calculates `days_left` (`1–49`), and constructs the exact 10-key JSON body.
   - `predictAirfare()` (`predictionService.js`) acquires one of `2` concurrency slots and calls `apiClient('/api/fare/predict', { method: 'POST', body })`.
   - Express forwards to `fare.py:predict_fare(payload: CatBoostFlightInput)`. Pydantic verifies literals and bounds.
   - `catboost_service.py:request_catboost_prediction()` sends HTTP `POST` to `https://air-fare-predictor-catboost-7000.onrender.com/predict`.
   - Upon receiving `{"predicted_price": ...}`, FastAPI generates a unique `prediction_id` (`PRED-xxxxxxxx`), prepends it to `_prediction_history` (max 150 records), persists `_prediction_history` JSON into TiDB table `app_settings` (`setting_key='catboost_prediction_history'`), and returns JSON with `prediction_id`.
2. **Event-Linked Proposal Trace:**
   - User navigates to `/booking` via `buildBookingContextFromPrediction(...)`, enters organizer name + idempotency key, keeps `Not Paid`, and clicks save.
   - `proposalsService.js:createUnpaidBookingWithEvent(payload)` posts to `POST /api/bookings/unpaid-with-event`.
   - `proposal_service.py:create_unpaid_booking_with_event()` checks `FlightBooking.idempotency_key` first to prevent duplicates, calls `verify_prediction_integrity()` to ensure `unit_fare_inr` hasn't been tampered with on the client, computes `_compute_verified_pricing()` server-side using `Decimal` `ROUND_HALF_UP`, inserts **one** `Event` (`EVTxxxx`) + `app_settings` metadata (`event_plan_meta_<id>`) + **one** `FlightBooking` (`SKY-BK-xxxxx`, status `Pending Payment`, `Not Paid`, QR payload hash) inside a single SQL transaction, commits, invalidates frontend caches (`events:`, `bookings:`, `dashboard:`, `notifications:`, `fare:history`), and displays the saved proposal without issuing a fake paid receipt.

---

## Parallel Direct Browser Trace (Geo & Media Path)

For `/india-explorer/:citySlug` and `/india-explorer/journey-planner`, geospatial discovery bypasses FastAPI entirely:
- **Places Discovery:** `placesService.js` -> `getPlacesCircuitBreakerState()` -> `POST https://places.googleapis.com/v1/places:searchText` & `searchNearby` with `X-Goog-Api-Key` and `X-Goog-FieldMask` -> normalized in memory (`SESSION_DISCOVERY_CACHE`).
- **Wikimedia Photos:** `wikimediaService.js` (concurrency = 1, 200ms gap) -> `GET https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&prop=imageinfo|categories&origin=*` -> confidence-scored & attributed on card render.
- **Road Routing:** `routingService.js` -> `GET https://router.project-osrm.org/table/v1/driving/...` (1 batch N×N matrix) -> nearest-neighbor + 2-opt ordering -> `POST https://routes.googleapis.com/directions/v2:computeRoutes` (`DRIVE`, `TRAFFIC_AWARE`) -> decodes `encodedPolyline` -> renders on Google Maps JS `<Map>`.
