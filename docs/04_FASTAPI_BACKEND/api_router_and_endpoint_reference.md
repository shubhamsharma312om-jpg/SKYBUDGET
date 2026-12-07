# Complete FastAPI Router & Endpoint Reference

All 11 routers + root health/dashboard handlers verified directly from `backend/app/main.py` and `backend/app/api/*.py`.

---

## 1. System, Health & Dashboard (`main.py`, `database.py`)

| Method | Endpoint | Purpose | Inputs | DB / External Calls | Output & Errors |
|---|---|---|---|---|---|
| `GET` | `/` | Root banner | None | None | JSON metadata |
| `GET` | `/health` | Uvicorn readiness probe | None | None | `{"backend_status": "ok"}` |
| `GET` | `/api/health` | Detailed runtime telemetry | None | Reads env `FASTAPI_PORT` | `{status, connected, service, runtime, port, timestamp}` |
| `GET` | `/api/dashboard/summary` | Unified dashboard data | None | Reads TiDB `events`, `passengers`, `budgets`, `expenses` + CatBoost history | Aggregated summary or honest `databaseConnected: false` |
| `GET` | `/api/database/health` | TiDB connectivity + TLS check | None | Runs `SELECT 1` via PyMySQL SSL | `200` connected; `503` unconfigured/unreachable; `500` invalid config |

---

## 2. CatBoost Airfare Estimator (`backend/app/api/fare.py`)

| Method | Endpoint | Purpose | Inputs | Internal Service | External / DB | Output & Errors |
|---|---|---|---|---|---|---|
| `GET` | `/api/fare/health` | Proxy CatBoost `/health` | None | `fetch_catboost_health` | HTTPX GET -> Render `/health` (`45s`) | `200` if healthy+loaded; `502`/`503`/`504` on error |
| `GET` | `/api/fare/model-info` | Fetch ML model metadata | None | `fetch_catboost_model_info` | HTTPX GET -> Render `/model-info` | Upstream model JSON (`MAE`, `RMSE`, features, version) |
| `POST` | `/api/fare/predict` | Run CatBoost fare inference | JSON `CatBoostFlightInput` + query `record_history=True`, `departure_date`, `booking_date`, `origin` | `request_catboost_prediction` | HTTPX POST -> Render `/predict`; updates `AppSetting('catboost_prediction_history')` if `record_history` | Predicted INR JSON + `prediction_id` (`422` validation, `502`/`503`/`504` upstream) |
| `GET` | `/api/fare/history` | List recorded predictions | None | `get_prediction_history` | Hydrates from TiDB `app_settings` (`catboost_prediction_history` + `event_plan_meta_*`) | `{total, predictions[]}` (max 150) |

---

## 3. Passengers (`backend/app/api/passengers.py`)

| Method | Endpoint | Purpose | Inputs | DB Tables | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/passengers` | Search & list passengers | Query: `search`, `preferred_airline`, `preferred_class`, `participation`, `sort_by`, `sort_dir` | Reads `passengers`, `event_passengers`, `budgets`, `expenses` | `503` DB error |
| `POST` | `/api/passengers` | Create traveller | JSON `PassengerCreate` | Inserts `passengers`; generates `P{id:04d}` | `409` duplicate email/phone; `422` invalid |
| `GET` | `/api/passengers/{passenger_id}` | Single passenger profile | Path `passenger_id` | Reads `passengers` + linked stats | `404` not found |
| `PUT` | `/api/passengers/{passenger_id}` | Update passenger | Path `passenger_id`, JSON `PassengerUpdate` | Updates `passengers` | `404`, `409` duplicate |
| `DELETE` | `/api/passengers/{passenger_id}` | Delete passenger | Path `passenger_id` | Deletes `passengers` (`CASCADE` `event_passengers`, `SET NULL` budgets/expenses) | `404` |

---

## 4. Events, Manifests & Quotations (`backend/app/api/events.py`)

| Method | Endpoint | Purpose | Inputs | DB Tables | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/events` | List & filter events | Query: `search`, `event_type`, `travel_type`, `status`, `departure_date`, `sort_by`, `sort_dir` | `events`, `event_passengers`, `budgets`, `expenses`, `flight_bookings`, `event_proposals`, `app_settings` | `503` |
| `POST` | `/api/events` | Atomic event creation | JSON `EventCreate` (supports nested `passengers`, `passenger_ids`, `event_budget`, `planner_metadata`, `generate_initial_quotation`) | Writes `events`, `passengers`, `event_passengers`, `budgets`, `app_settings` | `422` validation, `409` duplicate |
| `GET` | `/api/events/{event_id}` | Event full detail | Path `event_id` | Joined `events` + financial/proposal summary | `404` |
| `PUT` | `/api/events/{event_id}` | Update event & payment status | Path `event_id`, JSON `EventUpdate` (`status`, `payment_status`, `payment_method`, etc.) | Updates `events` + syncs linked `flight_bookings` & `event_proposals` via `apply_event_payment_update_in_tx` | `404`, `422` |
| `DELETE` | `/api/events/{event_id}` | Remove event | Path `event_id` | Deletes `events` (`CASCADE` manifest/proposals, `SET NULL` budgets/expenses/bookings) | `404` |
| `GET/POST/DELETE` | `/api/events/{event_id}/passengers` & `/{passenger_id}` | Manage event manifest | Path IDs + `EventPassengerAssignRequest` | Reads/modifies `event_passengers` & `passengers` | `404`, `409` |
| `GET/POST` | `/api/events/{event_id}/quotations` | Legacy planner quotations | Path `event_id`, optional `EventQuotationCreate` | Reads/writes `app_settings` (`event_quotations_<id>`) | `404` |

---

## 5. Proposals & Receipts (`backend/app/api/proposals.py`)

| Method | Endpoint | Purpose | Inputs | DB Tables | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/events/{event_id}/proposals` | List versioned proposals | Path `event_id` | Reads `events`, `event_proposals`, payment resolution | `404` |
| `POST` | `/api/events/{event_id}/proposals` | Generate new immutable proposal snapshot | Path `event_id`, JSON `EventProposalCreate` | Inserts `event_proposals` (`V1`, `V2`, ...), preserves payment as `Not Paid` | `404`, `422` |
| `PATCH` | `/api/events/{event_id}/proposals/{proposal_id}` | Update proposal workflow/template | Path IDs, JSON `EventProposalUpdate` | Updates `event_proposals` | `404`, `409` |
| `GET` | `/api/events/{event_id}/receipt` | Fetch official Payment Receipt | Path `event_id` | Reads `events`, `flight_bookings`, `booking_payments`, `event_proposals` | **`409`** if payment status is `Not Paid` or `Failed` |
| `POST` | `/api/bookings/unpaid-with-event` | Atomically save Book-a-Flight unpaid trip as 1 Event + 1 Booking | JSON `BookingCreate` (`demo_payment_status='Not Paid'`) + idempotency key | Verifies CatBoost price (`verify_prediction_integrity`), inserts `events` + `flight_bookings` + `app_settings` | `422`, `409`, `503` |

---

## 6. Bookings & Payments (`backend/app/api/bookings.py`)

| Method | Endpoint | Purpose | Inputs | External / DB | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/bookings/payment-config` | Inspect Razorpay vs Demo mode | None | Reads env (`RAZORPAY_KEY_ID`/`SECRET`) | Always `200` |
| `GET` | `/api/bookings` | Paginated booking list | Query: `search`, `status`, `payment_status`, `travel_type`, `sort_by`, `page`, `page_size` | `flight_bookings`, `booking_payments` | `503` |
| `POST` | `/api/bookings` | Create booking | JSON `BookingCreate` (with `idempotency_key`) | Calls `verify_prediction_integrity()` if `CATBOOST_PREDICTED`, inserts `flight_bookings` | `422` price mismatch/invalid, `409` |
| `GET` | `/api/bookings/{booking_id}` | Single booking + payment audit trail | Path `booking_id` | `flight_bookings` + `booking_payments` | `404` |
| `PATCH` | `/api/bookings/{booking_id}` | Update status/demo payment/seats | Path `booking_id`, JSON `BookingUpdate` | `flight_bookings` (recomputes `qr_payload_hash`) | `404`, `409` (cannot revert `Confirmed` to `Draft`), `422` |
| `DELETE` | `/api/bookings/{booking_id}` | Delete unpaid/cancelled booking | Path `booking_id` | Deletes `flight_bookings` | **`409`** if `Verified Paid` & `Confirmed` |
| `POST` | `/api/bookings/{booking_id}/payments/initiate` | Create Razorpay order (if configured) or record `Provider Unconfigured` | Path `booking_id`, JSON `PaymentInitiateRequest` | External HTTP POST `https://api.razorpay.com/v1/orders`; inserts `booking_payments` | `404`, `409` already paid/cancelled, `502` |
| `POST` | `/api/bookings/{booking_id}/payments/verify` | Verify Razorpay HMAC-SHA256 signature | Path `booking_id`, JSON `PaymentVerifyRequest` | `hmac.compare_digest` SHA-256 verification; updates `flight_bookings` -> `Confirmed`/`Verified Paid` + inserts `booking_payments` | `400` signature mismatch, `503` |

---

## 7. Budgets, Expenses, Analytics, Notifications & Settings (`budgets.py`, `expenses.py`, `analytics.py`, `notifications.py`, `settings.py`)

| Router Prefix | Endpoint(s) | Purpose | Key Queries / Payloads |
|---|---|---|---|
| `/api/budgets` | `GET`, `POST`, `GET/{id}`, `PUT/{id}`, `DELETE/{id}` | Manage `EVENT` and `INDIVIDUAL` INR budgets with live spent rollups | Filters: `search`, `budget_type`, `event_id`, `passenger_id`, `status`, `sort_by`, `sort_dir`; validates `currency == "INR"` |
| `/api/expenses` | `GET`, `POST`, `GET/{id}`, `PUT/{id}`, `DELETE/{id}` | Record & manage INR expense ledger entries | Filters: `search`, `category`, `date_from`, `date_to`, `budget_id`, `event_id`, `passenger_id`; returns affected budget deltas |
| `/api/analytics` | `GET /api/analytics/summary` | Server-aggregated overview, category breakdown, monthly trends & utilization | SQL counts/sums across `budgets`, `expenses`, `events`, `passengers` |
| `/api/reports` | `GET /api/reports/summary` | Executive counts, aggregate INR metrics, average predicted fare & availability booleans | Cross-table SQL aggregations + CatBoost history average |
| `/api/notifications` | `GET`, `POST /sync`, `PATCH/{id}/read`, `POST /mark-all-read`, `DELETE/{id}` | Rule-synced alert inbox (soft-delete `is_deleted=1`) | Filters: `category`, `status` (`unread`/`read`/`all`), `sort`, `limit` (`1–500`) |
| `/api/settings` | `GET`, `PUT`, `POST /reset` | Persist General defaults, CatBoost travel prefs, Notification rules + DB counts | Validates whitelist enums (`ALLOWED_DATE_FORMATS`, `INR`, `ALLOWED_PREF_*`) |
