# Project Scope, Boundaries & Known Limitations

## 1. Strictly Defined Geographic & Aviation Scope

Verified from `src/shared/constants/airports.js`, `src/modules/india-explorer/indiaAirportsData.js`, and `backend/app/schemas/fare.py`:

- **Supported Cities & Airport Hubs (Exactly 6 Domestic Indian Metros):**
  1. **Delhi (`DEL`)** — Indira Gandhi International Airport (`28.5562° N, 77.1000° E`)
  2. **Mumbai (`BOM`)** — Chhatrapati Shivaji Maharaj International Airport (`19.0896° N, 72.8656° E`)
  3. **Bangalore (`BLR`)** — Kempegowda International Airport (`13.1986° N, 77.7066° E`)
  4. **Kolkata (`CCU`)** — Netaji Subhash Chandra Bose International Airport (`22.6547° N, 88.4467° E`)
  5. **Hyderabad (`HYD`)** — Rajiv Gandhi International Airport (`17.2403° N, 78.4294° E`)
  6. **Chennai (`MAA`)** — Chennai International Airport (`12.9941° N, 80.1709° E`)
- **Currency Constraint:** Strictly **Indian Rupee (`INR` / `₹`)**. Backend Pydantic validators in `BudgetCreate` and `settings_notifications_service.py` reject non-`INR` currencies (`HTTP 422`).
- **Lead-Time Prediction Horizon:** The CatBoost ML contract (`CatBoostFlightInput`) enforces **`1 <= days_left <= 49`** and **`0 < duration <= 48`** hours (`source_city != destination_city`).

*(Note: `bookingUtils.js` includes a UI lookup map `CITY_AIRPORTS` with extra entries like Ahmedabad, Pune, Goa, and Jaipur for display formatting, while the actual CatBoost ML schema and Smart India Explorer support strictly the 6 hubs above.)*

---

## 2. Explicit Separation Between Operational Records & Planning Estimates

| Aspect | Operational Workflow (`/events`, `/booking`, `/financial-management`) | Exploratory Planning Workflow (`/india-explorer/journey-planner`) |
|---|---|---|
| **Database Persistence** | Persisted in TiDB Cloud (`events`, `budgets`, `expenses`, `flight_bookings`, `event_proposals`). | Browser-session memory (`React` state + `SESSION_DISCOVERY_CACHE` / `SESSION_ROUTE_CACHE`); does **not** write to operational DB tables. |
| **Airfare Estimates** | Verified via `verify_prediction_integrity()` before saving Bookings or Event-linked bookings; rejects tampered unit prices (`HTTP 422`). | Calls `predictAirfare(..., { recordHistory: false })` per flight leg; clearly labeled **CatBoost Planning Estimate**. |
| **Flight Timings** | User configures airline/slot/flight metadata (`booking_service.py`). | Uses honest indicative planning windows (`FLIGHT_PLANNING_WINDOWS`: e.g., `Morning (~09:30 planned slot)`); **not** live GDS schedules. |
| **Hotels, Meals & Ground Transport** | Recorded only when the event manager logs real `Budget` or `Expense` items in INR. | Calculated from transparent per-city planning baselines (`cityCostAssumptions.js`, `cityTransportAssumptions.js`) + live road distances (`routingService.js`); **not** live hotel reservations or cab dispatches. |

---

## 3. Verified Limitations & Assumptions

1. **No Authentication / Multi-User RBAC:**  
   There is no user login, JWT/OAuth session management, or role permission matrix implemented in `backend/app/` or `src/`.
2. **Payment Mode Flexibility (`live_gateway_configured` vs. `demonstration_workflow`):**  
   Live Razorpay checkout (`POST /api/bookings/{id}/payments/initiate` & `/verify`) executes only when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are configured. When unconfigured, SKYBUDGET stays in **Demonstration Mode** (`get_payment_gateway_status`), explicitly stating that no real money is transferred while allowing manual event/booking status updates (`Paid`, `Not Paid`, `Failed`), or rejecting live gateway initiation cleanly (`Provider Unconfigured`) without inventing fake transaction IDs.
3. **Render Cold-Start Latency:**  
   Because the CatBoost ML service runs on Render (`https://air-fare-predictor-catboost-7000.onrender.com`), idle instances can take 30–45 seconds on first wake-up. Both FastAPI (`UPSTREAM_PREDICT_TIMEOUT_SECONDS = 45s`) and Express/Frontend (`48s–52s`) configure matching timeouts with friendly cold-start retry messages.
4. **Google Places Terms & Quota Boundaries:**  
   Place results are never stored permanently in TiDB; when Google Places API v1 returns `HTTP 429 / RESOURCE_EXHAUSTED`, the circuit breaker opens for 15 minutes (`DEFAULT_COOLDOWN_MS`) and serves curated fallback attractions for the 6 cities so users are never blocked, without silently rotating backup keys to bypass project quotas.
5. **Verified-Free / Unverified Entry Fees & Opening Hours:**  
   Attraction fees come from structured data or curated verified domestic landmark tariffs (`attractionTicketFees.js`); unknown fees remain `Not Available` and are excluded from totals unless manually overridden. Similarly, missing Google Places `weekdayDescriptions` remain `Unverified Hours` in route schedules.
