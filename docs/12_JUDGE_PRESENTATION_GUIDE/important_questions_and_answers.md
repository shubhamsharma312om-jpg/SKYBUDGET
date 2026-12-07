# Important Judge Questions & Answers (Code-Grounded)

Detailed, accurate answers grounded strictly in the implemented SKYBUDGET source files (`src/`, `backend/app/`, `server.ts`).

---

### 1. What is SKYBUDGET?
SKYBUDGET (*Plan Events. Predict Airfare. Control Travel Budgets.*) is an intelligent airfare prediction, event-travel operations, INR financial management, customer proposal/booking, and multi-city Indian journey planning platform built for corporate event managers, travel coordinators, finance controllers, and group planners.

### 2. Why did you build this project?
Corporate event travel normally breaks across disconnected spreadsheets: guessing ticket prices manually, losing track of passenger manifests (`event_passengers`), confusing unpaid customer quotes with confirmed bookings, and discovering budget overruns after an event finishes. SKYBUDGET unifies AI ticket forecasting, operational tracking, client proposals, booking/receipt verification, and multi-city itinerary costing in one INR platform.

### 3. Who are the stakeholders?
1. **Corporate Event Managers** (planning events, manifests, proposals, schedules).
2. **Travel Desk Coordinators** (airfare prediction, bookings, seats, multi-city exploration).
3. **Finance Controllers** (budget allocations, expense ledger audits, threshold alerts, PDF/XLSX/CSV reports).
4. **Corporate Clients** (reviewing versioned proposals & receiving QR-verified receipts).
5. **Group / Family Planners** (discovering attractions and budgeting 6-city trips).

### 4. Why did you choose React (+ Vite)?
React 19 with Vite 8 gives us fast modular UI composition across 22 routes (`AppRouter.jsx`), shared design-system components (`src/design-system/`), client-side SWR caching (`dataCacheService.js`), rich Recharts dashboards, interactive `@vis.gl/react-google-maps` views, and pure-JS vector PDF 1.4 generation without server round-trips.

### 5. Why did you choose Python FastAPI?
FastAPI (`backend/app/main.py`) provides automatic Pydantic v2 schema validation (`422`), clean dependency injection (`Depends(get_db)`), async HTTPX concurrency for proxying Render ML calls without blocking workers, interactive OpenAPI docs, and clean router separation across 11 domain modules.

### 6. Why did you choose TiDB Cloud?
TiDB Cloud Starter is a cloud-native, distributed, serverless SQL database with elastic scaling, strong transactional ACID guarantees (`events` + `flight_bookings` + `budgets` atomic commits), and built-in encrypted TLS connectivity (`port 4000`, `CERT_REQUIRED`).

### 7. How is TiDB compatible with MySQL?
TiDB speaks the MySQL wire protocol cleanly. In SKYBUDGET, `backend/app/db/session.py` connects using standard `SQLAlchemy 2.0.36` + `PyMySQL 1.1.1` (`mysql+pymysql://...`, `utf8mb4`), runs standard Alembic migrations (`0001`–`0003`), and uses MySQL dialects such as `sqlalchemy.dialects.mysql.insert(...).on_duplicate_key_update()` (`settings_notifications_service.py`).

### 8. Why did you use CatBoost?
8 out of the 10 flight input features (`airline`, `flight`, `source_city`, `departure_time`, `stops`, `arrival_time`, `destination_city`, `class`) are categorical strings. **CatBoostRegressor** natively models high-cardinality categorical combinations using ordered target encoding and oblivious trees without sparse manual one-hot matrices.

### 9. How does the prediction model work in SKYBUDGET?
The trained `CatBoost Regressor` runs on an independent Render microservice (`https://air-fare-predictor-catboost-7000.onrender.com`). Our FastAPI backend exposes `/api/fare/health`, `/api/fare/model-info`, `/api/fare/predict`, and `/api/fare/history`, forwarding validated 10-feature JSON payloads over `httpx` and recording signed `PRED-xxxxxxxx` predictions in TiDB (`app_settings`).

### 10. What are the 10 model input features?
Defined strictly in `backend/app/schemas/fare.py` (`CatBoostFlightInput`):  
1. `airline` (`Air_India`, `Vistara`, `Indigo`, `SpiceJet`, `AirAsia`, `GO_FIRST`)  
2. `flight` (string, e.g., `"UK-955"`)  
3. `source_city` (`Delhi`, `Mumbai`, `Bangalore`, `Kolkata`, `Hyderabad`, `Chennai`)  
4. `departure_time` (`Early_Morning`, `Morning`, `Afternoon`, `Evening`, `Night`, `Late_Night`)  
5. `stops` (`zero`, `one`, `two_or_more`)  
6. `arrival_time` (same 6 time slots)  
7. `destination_city` (same 6 cities, `!= source_city`)  
8. `class` (`Economy`, `Business` — Pydantic `alias="class"`)  
9. `duration` (`float`, `> 0` and `<= 48` hours)  
10. `days_left` (`int`, `1` to `49` days ahead of booking date)

### 11. How does the frontend communicate with the backend?
`src/services/apiClient.js` sends same-origin `/api/*` requests (`48s` timeout) to Express (`server.ts` on port `3000`), which reverse-proxies them (`52s` timeout) to FastAPI (`127.0.0.1:8001` or external `FASTAPI_BACKEND_URL`). In split deployments, `VITE_API_BASE_URL` + FastAPI `CORSMiddleware` support cross-origin calls—while `apiClient.js` explicitly blocks calling the ML Render URL directly so browser clients always go through FastAPI validation.

### 12. How does FastAPI communicate with CatBoost?
Through `backend/app/services/catboost_service.py` using `httpx.AsyncClient(timeout=45.0)` targeting `get_catboost_base_url()` (`/health`, `/model-info`, `/predict`), converting timeouts into `504` (`cold-start` guidance) and malformed/failed responses into `502`/`503`.

### 13. How is the database connected?
`backend/app/db/session.py` creates a singleton SQLAlchemy engine configured by `TiDBSettings` (`config.py`), enforces verified SSL/TLS (`ssl.create_default_context()` + `CERT_REQUIRED` + `certifi`/OS CAs), enables `pool_pre_ping=True`, `pool_recycle=280`, `pool_size=10`, `max_overflow=15`, and injects per-request `Session` objects via `get_db()` with mandatory `db.close()` cleanup.

### 14. How are records stored and retrieved cleanly?
All SQL operations go through SQLAlchemy ORM (`travel.py`, `booking.py`). Writes generate surrogate IDs via `db.flush()`, assign deterministic human codes (`P0001`, `EVT0001`, `SKY-BK-00001`), commit atomically (`db.commit()`), and roll back on errors. Reads use bulk batch queries (`_batch_serialize_events`, `_batch_serialize_passengers`, `resolve_event_payment_and_booking_map`) to prevent N+1 query storms.

### 15. How do you calculate the complete journey budget?
Verified in `src/modules/journey-planner/services/budgetEstimatorService.js` (`computeFullJourneyBudget`):
`Grand Total = Airfare + Accommodation + Food + Local Transportation + Attraction Tickets + Miscellaneous Expenses + Contingency`, where `Contingency = round(applicableExpensesBase * contingencyPct / 100)` (`0–50%`, default `10%`).

### 16. How do you prevent incorrect financial calculations?
1. Unavailable categories (unestimated CatBoost legs, `APPROXIMATE_FALLBACK` road routes, unverified ticket fees) remain `null` and display **`Unavailable`** / **`Not Available`** rather than zero—triggering **`Partial`** budget badges.
2. Negative numbers entered by users are caught cleanly (`parseStrictNonNegativeNumber`) and clamped to `₹0` with inline warnings.
3. Server-side booking pricing (`_compute_verified_pricing`) uses Python `Decimal` `ROUND_HALF_UP` and validates predicted fares within `₹0.05` via `verify_prediction_integrity()`.
4. Chart percentages use Hamilton largest-remainder apportionment (`allocateExactPercentages`) so non-zero slices sum to strictly `100.0%`.

### 17. What happens if the ML service is unavailable?
FastAPI returns `503`/`504`, `FareEstimatorPage` disables prediction submission cleanly with cold-start retry guidance, `MultiCityJourneyPlannerPage` sets that leg's status to `UNAVAILABLE` (`perTravellerFare: null`) with `"No fake estimate generated"`, and `BookingFlowPage` refuses unverified `CATBOOST_PREDICTED` submissions (`422`) rather than guessing prices.

### 18. What happens if Google Places is unavailable?
`placesService.js` checks `getPlacesCircuitBreakerState()`. When quota is exhausted (`429` / `RESOURCE_EXHAUSTED`) or offline, it serves verified session cache results first or loads curated landmark data across all 6 hubs & 6 categories from `curatedFallbackAttractions.js`, clearly tagged `CURATED_FALLBACK`.

### 19. How do you handle external API quota limits?
`placesService.js` implements a persistent session **`CLOSED` -> `OPEN` -> `HALF_OPEN`** circuit breaker (`15-minute` cooldown on `RESOURCE_EXHAUSTED`), aborts remaining batch queries immediately once tripped, caches city results in memory (`SESSION_DISCOVERY_CACHE`), and **never** automatically rotates `VITE_GOOGLE_MAPS_API_KEY_BACKUP` to bypass quotas (`mapsKeyConfig.js`). Wikimedia Commons also throttles sequentially (`concurrency=1`, `200ms` gap).

### 20. How does multi-city journey planning work?
`journeyValidation.js` validates city sequences (`>=2` hubs, `DEL`–`MAA`, adjacent hubs distinct), verifies chronological dates & `1–49` day CatBoost bounds per leg, derives realistic local sightseeing hours (`cityWindows`), estimates CatBoost leg fares (`recordHistory: false`), renders distinct curved flight arcs vs. ground polylines (`MultiCityJourneyMap.jsx`), and feeds all downstream budget & itinerary calculators.

### 21. How do you optimize sightseeing routes?
`routingService.js` fetches one batch `N×N` road matrix from **OSRM Table API**, runs a greedy nearest-neighbor construction with verified Google Places opening-hour penalties (`CLOSED_TODAY` / `OUTSIDE_HOURS`) and early-closing urgency, refines the loop with **2-Opt** (`Airport -> Stops -> Airport`), and retrieves traffic-aware turn-by-turn polylines from **Google Routes API v2** (falling back to OSRM Route or unplotted Haversine estimates).

### 22. How do you calculate local transportation?
`transportEstimatorService.js` reuses Phase 4 route segments (deduplicated so return airport transfers never double-count), charges **only** `LIVE_ROAD_ROUTE` legs, computes `max(minFare, baseFare + dist * perKmRate) + airportSurcharge` per leg, multiplies by traveller tickets (`Budget` public transit) or vehicles (`ceil(pax / 4)` for `Standard` cab, `ceil(pax / 6)` for `Premium` SUV), and omits `APPROXIMATE_FALLBACK` distances.

### 23. How does day-wise itinerary generation work?
`itineraryBuilderService.js` (`buildIntelligentDayWiseItinerary`) maps flights, multi-day stop offsets (`computeAutoDayOffsetsForCity`), morning breakfast & midday lunch breaks, routed sightseeing arrivals/departures, verified opening hours, hotel overnight rest blocks, and pro-rated daily expenditure into chronological `Day 1..N` cards—allowing users inside `JourneyTimelineSection.jsx` to tweak Start Time, Pace, Auto-Spread, or move stops across stay days.

### 24. What are the project limitations?
1. No user login/authentication or RBAC role system implemented yet.
2. CatBoost model predictions are constrained to `1–49` days lead time and 6 Indian hubs/6 carriers.
3. Render free-tier ML cold starts can take up to 30–45 seconds on first wake-up.
4. Journey Planner hotel nights, meal rates, cab tariffs, and flight slot clocks are transparent planning estimates—not live GDS/hotel/cab bookings—and unverified monument entry fees remain `Not Available` unless entered manually.
5. Without `RAZORPAY_KEY_ID`/`SECRET`, payments operate in explicit Demonstration Settlement mode.

### 25. How is the application deployed?
Built via `npm run build` (`ensure-backend.mjs` + `vite build` + `esbuild server.ts`), served by Node Express (`server.js` :3000) managing a local FastAPI Uvicorn worker (`127.0.0.1:8001` or external `FASTAPI_BACKEND_URL`), connected over TLS to TiDB Cloud (`:4000`) and via HTTPX to the Render CatBoost microservice.

### 26. How do you protect database credentials and API keys?
- TiDB credentials, Razorpay secrets, and server ML URLs reside exclusively in server-side env vars (never `VITE_*`).
- `.env.local` is confirmed Git-ignored.
- Frontend browser keys (`VITE_GOOGLE_MAPS_API_KEY`) support domain restrictions, are never printed to logs, and `sanitizeSecretFreeMessage()` scrubs `AIza...` / `?key=` tokens before any error renders.
- All SQL runs via parameterized SQLAlchemy expressions preventing SQL injection.

### 27. What makes this project genuinely useful for event managers?
An event manager can forecast 20-delegate airfares in seconds, convert that exact quote atomically into a saved Event + Passenger Manifest + Budget, issue a branded **Customer Proposal PDF** without falsely marking it paid (`409` receipt protection), verify settlement to unlock QR receipts, catch `75%/90%/100%` budget overruns automatically via rule notifications, and plan complete 6-city side itineraries with exportable vector PDFs.
