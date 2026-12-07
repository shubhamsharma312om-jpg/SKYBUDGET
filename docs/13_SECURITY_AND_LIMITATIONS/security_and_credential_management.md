# Security Architecture & Credential Management

Verified directly across `backend/app/core/config.py`, `backend/app/services/`, `src/services/apiClient.js`, and `src/modules/india-explorer/services/placesService.js`.

---

## 1. Credential & Environment Isolation

1. **Zero Secret Bundling into Frontend:**  
   Sensitive server secrets (`TIDB_PASSWORD`, `DATABASE_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `CATBOOST_API_URL`) do **NOT** use Vite's `VITE_` prefix and therefore never exist inside `dist/` JavaScript bundles.
2. **Git-Ignored Local Env Files (`.gitignore`):**  
   `.env` and `.env.local` remain strictly untracked by Git (`TRACKED_ENV_LOCAL_COUNT = 0`), while `.env.example` holds only empty or public placeholder defaults.
3. **Browser Key Redaction (`placesService.js`):**  
   `sanitizeSecretFreeMessage()` actively strips Google API keys matching `/AIza[0-9A-Za-z_-]{20,}/g` and query strings `[?&]key=...` from all thrown errors or UI banners.
4. **Placeholder Rejection (`config.py`):**  
   `_is_placeholder()` refuses mock `<SECRET>`, `YOUR_...`, `CHANGE_ME`, `REPLACE_ME`, or blank credential strings, failing safely with `503` rather than authenticating dangerously.

---

## 2. Database, API & Financial Tamper Protections

| Security Control | Implementation Location | Mechanism |
|---|---|---|
| **TLS 1.2+ Mandatory DB Transport** | `backend/app/db/session.py` (`build_ssl_connect_args`) | Enforces `ctx.check_hostname = True` and `ctx.verify_mode = ssl.CERT_REQUIRED` against OS/Certifi/TiDB CA bundles. |
| **SQL Injection & Schema Hardening** | `config.py` + `models/*` | Validates DB identifier regex `^[A-Za-z][A-Za-z0-9_]{0,63}$`, blocks `'sys'` schema, and uses parameterized SQLAlchemy ORM queries everywhere. |
| **CatBoost Price-Tamper Guard** | `catboost_service.py` (`verify_prediction_integrity`) | Rejects booking requests (`422`) whose `unit_fare_inr`, route, carrier, stops, duration, or class do not match the server-stored `PRED-xxxxxxxx` record in TiDB. |
| **Payment Cryptographic Verification** | `booking_service.py` (`verify_booking_payment`) | Verifies Razorpay checkout callbacks server-side using constant-time `hmac.compare_digest` over HMAC-SHA256 (`order_id\|payment_id`). |
| **Idempotency Replay Defense** | `FlightBooking.idempotency_key` & `BookingPayment.idempotency_key` | Unique SQL constraints + pre-check guards prevent double clicks or network retries from creating duplicate bookings, events, or payment orders. |
| **Confirmed Booking & Receipt Lock** | `booking_service.py` & `proposal_service.py` | Blocks deletion (`409`) of `Verified Paid` + `Confirmed` bookings and blocks `/receipt` (`409`) for unpaid or failed events. |
| **Reverse Proxy Guardrails** | `server.ts` + `apiClient.js` | Caps `/api` raw payloads at `256kb`, blocks direct ML bypasses in `resolveApiBaseUrl()`, and restricts CORS methods & origins cleanly. |
