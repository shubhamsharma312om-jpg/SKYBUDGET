# Backend Request Validation & Error Handling

## 1. Strict Input Validation (Pydantic v2)

All request payloads enter FastAPI through strongly typed Pydantic `BaseModel` schemas (`backend/app/schemas/`):

### A. CatBoost Schema (`backend/app/schemas/fare.py` — `CatBoostFlightInput`)
- `model_config = ConfigDict(populate_by_name=True, extra="forbid")` -> rejects unknown unexpected keys (`422`).
- `airline`: strictly `"SpiceJet" | "AirAsia" | "Vistara" | "GO_FIRST" | "Indigo" | "Air_India"`.
- `source_city` & `destination_city`: strictly `"Delhi" | "Mumbai" | "Bangalore" | "Kolkata" | "Hyderabad" | "Chennai"`, plus `@model_validator` enforcing `source_city != destination_city`.
- `departure_time` & `arrival_time`: strictly `"Early_Morning" | "Morning" | "Afternoon" | "Evening" | "Night" | "Late_Night"`.
- `stops`: `"zero" | "one" | "two_or_more"`.
- `class` (Python field `class_type`, alias `"class"`): `"Economy" | "Business"`.
- `flight`: non-empty trimmed string (`min_length=1, max_length=32`).
- `duration`: float strictly **`> 0.0` and `<= 48.0`**.
- `days_left`: integer strictly **`1 <= days_left <= 49`**.

### B. Travel Operations Schemas (`backend/app/schemas/travel.py`)
- **`PassengerCreate` / `PassengerUpdate`:** Strips blanks, enforces valid email regex (`_EMAIL_RE`), phone digits count `7–15` (`_PHONE_CHARS_RE`), `date_of_birth` between `1900-01-01` and today. Backend service (`travel_service.py`) also runs case-insensitive duplicate checks on email & phone (`HTTP 409`).
- **`EventCreate` / `EventUpdate`:** Normalizes status (`Planned`, `Confirmed`, `Ongoing`, `Completed`, `Cancelled`), enforces `return_date >= departure_date`, enforces `passenger_count` `1–500` (`1` locked when `travel_type == "INDIVIDUAL"`), auto-generates `event_name` for `INDIVIDUAL` trips if omitted, and requires `event_name` for `GROUP` events.
- **`BudgetCreate` / `BudgetUpdate`:** Rejects `currency != "INR"`, bounds `0 < allocated_amount <= 999999999.99`, and enforces mutual exclusivity: `EVENT` budgets require `event_id` (no `passenger_id`), whereas `INDIVIDUAL` budgets require `passenger_id` (no `event_id`).
- **`ExpenseCreate` / `ExpenseUpdate`:** Validates `amount > 0`, `expense_date` between `1900-01-01` and `2100-12-31`, non-blank `category` (`<=80` chars) and `description` (`2–500` chars).
- **`EventProposalCreate` / `Update`:** Validates `template_key` (`EXECUTIVE`, `PREMIUM_TRAVEL`, `VIBRANT_JOURNEY`) and customer email format.

### C. Booking & Payment Schemas (`backend/app/schemas/booking.py`)
- **`BookingCreate`:**
  - `ticket_count`: `1–500`.
  - `seat_preferences`: normalized uppercase, verified against regex `^([1-9][0-9]?)[A-F]$`, rejects duplicates and rejects `len(seat_preferences) > ticket_count`.
  - Cross-field rules: `source_city.lower() != destination_city.lower()`, `return_date >= departure_date`, and requires `organizer_name` (or at least one passenger name) unless `save_as_draft=True`.

---

## 2. Deterministic Error Handling & HTTP Status Codes

Every error across FastAPI follows the normalized envelope `{"error": "<readable message>", "detail": ...}`:

| HTTP Status | Trigger Conditions Across Backend |
|---|---|
| **`400 Bad Request`** | Cryptographic HMAC-SHA256 signature mismatch in `verify_booking_payment()`. |
| **`404 Not Found`** | Unknown `passenger_id`, `event_id`, `budget_id`, `expense_id`, `booking_id`, `proposal_id`, or `notification_id`. |
| **`409 Conflict`** | Duplicate passenger email/phone; SQL `IntegrityError`; deleting a `Verified Paid` + `Confirmed` booking; reverting `Confirmed` booking to `Draft`; initiating payment on `Cancelled` or already-paid booking; requesting `/receipt` for an unpaid event (`Not Paid` / `Failed`). |
| **`422 Unprocessable Entity`** | Pydantic field validation failures; price-tamper mismatch in `verify_prediction_integrity()` (route/airline/flight/duration/price mismatch against `PRED-xxxxxxxx`); negative/invalid discount bounds (`>100%` or `>base_total`); non-INR currency. |
| **`502 Bad Gateway`** | Malformed JSON or upstream 5xx returned by CatBoost 7000 API or Razorpay Orders API. |
| **`503 Service Unavailable`** | Missing TiDB credentials (`DATABASE_URL`/`TIDB_PASSWORD`), `SQLAlchemyError`, connection refused from CatBoost API, or missing Razorpay secret during live verification. |
| **`504 Gateway Timeout`** | Upstream CatBoost API `/health` or `/predict` exceeded `45.0s` (typically Render cold-start wake-up). |
