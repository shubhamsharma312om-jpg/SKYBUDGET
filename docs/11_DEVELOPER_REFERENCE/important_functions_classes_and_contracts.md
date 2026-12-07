# Important Functions, Classes & Canonical Data Contracts

## 1. Key Backend Classes & Functions (`backend/app/`)

| Symbol | File | Responsibility |
|---|---|---|
| `TiDBSettings` & `get_tidb_settings()` | `core/config.py` | Resolves TiDB DSN/env parameters, rejects placeholders & `sys` schema |
| `get_engine()`, `get_db()`, `check_database_health()` | `db/session.py` | Singleton SSL engine pool + request session injector + `SELECT 1` probe |
| `CatBoostFlightInput` | `schemas/fare.py` | Exact 10-feature Pydantic validation model (`alias="class"`, `extra="forbid"`) |
| `request_catboost_prediction()` & `verify_prediction_integrity()` | `services/catboost_service.py` | Proxies Render `/predict`, persists `PRED-xxxxxxxx` in TiDB `AppSetting`, blocks tampered booking fares |
| `create_event()`, `update_event()`, `_batch_serialize_events()` | `services/travel_service.py` | Atomic multi-table event creation, payment sync, N+1-free serialization |
| `create_event_proposal()`, `get_event_receipt()`, `create_unpaid_booking_with_event()` | `services/proposal_service.py` | Versioned proposal snapshots, `409` receipt guard when unpaid, atomic 1-Event + 1-Booking save |
| `_compute_verified_pricing()`, `initiate_booking_payment()`, `verify_booking_payment()` | `services/booking_service.py` | Decimal `ROUND_HALF_UP` pricing, QR payload SHA-256 hash, Razorpay orders & HMAC verification |
| `sync_rule_notifications()` & `compute_budget_financials()` | `services/settings_notifications_service.py` | 20s-cooled threshold alert generator using `ON DUPLICATE KEY UPDATE` |

---

## 2. Key Frontend Functions & Services (`src/`)

| Symbol | File | Responsibility |
|---|---|---|
| `apiClient()`, `resolveApiBaseUrl()` | `services/apiClient.js` | Centralized HTTP JSON wrapper (`48s` timeout, structured errors, Render host protection) |
| `fetchWithCache()`, `invalidateCache()` | `services/dataCacheService.js` | SWR cache engine with domain TTLs & cross-module cache invalidation |
| `predictAirfare()`, `buildCatBoostCanonicalKey()` | `services/predictionService.js` | Canonical memoization, 2-slot concurrency queue, retry & AbortSignal support |
| `buildCatBoostPredictionPayload()`, `calculateDaysLeft()` | `modules/shubham/fare-estimator/fareEstimatorDefaults.js` | Constructs 10-feature ML contract & enforces `1–49` lead-day window |
| `discoverCityAttractions()`, `tripPlacesCircuitBreaker()` | `modules/india-explorer/services/placesService.js` | Batch Places v1 discovery + 15m `RESOURCE_EXHAUSTED` circuit breaker + curated fallback |
| `optimizeSightseeingRoute()` | `modules/india-explorer/services/routingService.js` | OSRM N×N matrix -> opening-hour heuristic + 2-opt -> Google Routes v2 / OSRM polylines |
| `findWikimediaPhotoForAttraction()` | `modules/india-explorer/services/wikimediaService.js` | Confidence-scored (`>=62`) MediaWiki image & CC license resolver |
| `validateAndAnalyzeJourney()` | `modules/journey-planner/services/journeyValidation.js` | Multi-city chronological & CatBoost leg validator + available sightseeing hours |
| `computeFullJourneyBudget()`, `computeContingencyAllowance()` | `modules/journey-planner/services/budgetEstimatorService.js` | Computes Hospitality, null-safe Grand Total & Contingency reserve |
| `computeCityTransportCost()` | `modules/journey-planner/services/transportEstimatorService.js` | Deduplicated live-road transport estimator per mode & vehicle capacity |
| `computeAttractionTicketsBudget()`, `computeMiscellaneousBudget()` | `modules/journey-planner/services/extrasEstimatorService.js` | Verified ticket fees/overrides & flexible per-person/fixed misc expenses |
| `buildCategoryDistributionData()`, `computeBudgetScenarios()`, `evaluateUserBudgetStatus()` | `modules/journey-planner/services/journeyDashboardService.js` | Hamilton exact 100.0% charts, non-mutating scenarios, budget utilization & alerts |
| `buildIntelligentDayWiseItinerary()` | `modules/journey-planner/services/itineraryBuilderService.js` | Merges flights, stops, meals, hotel rest, per-day costs & daily overload/hours warnings |
| `buildJourneyBudgetPdfBytes()` | `modules/journey-planner/services/journeyBudgetReportPdf.js` | Multi-page pure-JS Vector A4 PDF 1.4 generator with 8 structured sections |

---

## 3. Canonical JSON Request/Response Contracts

### A. CatBoost Predict (`POST /api/fare/predict`)
**Request:**
```json
{
  "airline": "Indigo",
  "flight": "6E-505",
  "source_city": "Hyderabad",
  "departure_time": "Morning",
  "stops": "zero",
  "arrival_time": "Afternoon",
  "destination_city": "Delhi",
  "class": "Economy",
  "duration": 2.25,
  "days_left": 14
}
```
**Response:**
```json
{
  "success": true,
  "model": "CatBoost Regressor",
  "model_version": "2.0",
  "predicted_price": 5180.0,
  "currency": "INR",
  "route": "Hyderabad -> Delhi",
  "flight": "6E-505",
  "class": "Economy",
  "message": "Prediction completed successfully",
  "prediction_id": "PRED-7f9e2b10",
  "predicted_at": "2026-12-07T08:30:00+00:00"
}
```

### B. Unpaid Event-Linked Booking (`POST /api/bookings/unpaid-with-event`)
Creates 1 `Event` + 1 `FlightBooking` (`payment_status: "Not Paid"`) when `fare_source_type: "CATBOOST_PREDICTED"` passes `verify_prediction_integrity()`, returning `{"event": {...}, "booking": {...}}`.
