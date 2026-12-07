# Backend Business Logic Services & Data Flow

All business rules execute inside `backend/app/services/`, leaving routers (`backend/app/api/*.py`) thin and declarative.

---

## 1. Service Module Breakdown

### A. `travel_service.py` (Operational CRUD, Atomic Event Planner & Financial Rollups)
- **Batch N+1 Elimination:** `_batch_serialize_passengers()` and `_batch_serialize_events()` bulk-load junction counts, budgets, linked expenses, `AppSetting` planner metadata, and resolved proposal/booking status via `resolve_event_payment_and_booking_map()` instead of querying inside per-row loops.
- **Atomic Event Creation (`create_event`):** Inside one database transaction:
  1. Inserts `Event` with temporary `TMP-...` code, calls `db.flush()`, and stamps canonical `EVT{id:04d}`.
  2. Attaches existing `passenger_ids` AND/OR creates new inline `Passenger` rows (`P{id:04d}`), inserting deduplicated `EventPassenger` rows while catching duplicate conflicts cleanly.
  3. Creates linked `EVENT` `Budget` if `event_budget` is supplied.
  4. Saves structured planner JSON into `AppSetting(setting_key=f"event_plan_meta_{event.id}")` (including `prediction_context`, `fare_summary`, `budget_overview`, `payment_info`).
  5. Optionally creates an initial snapshot in `event_quotations_<id>` if `generate_initial_quotation=true`.
- **Event Status & Payment Sync (`update_event`):** Updates event columns and delegates any `payment_status` / `payment_method` change to `apply_event_payment_update_in_tx()` so `FlightBooking`, `EventProposal`, `AppSetting`, and `Event.status` stay 100% consistent without creating duplicate records.

### B. `proposal_service.py` (Customer Proposals, Unpaid Booking-with-Event & Receipt Gating)
- **Versioned Proposal Snapshots (`create_event_proposal`):** Queries `MAX(version)` for `event_id`, increments `version`, formats `SKY-PRP-YYYYMMDD-EVTxxxx-V{version}`, freezes route/schedule/roster/fare totals into `snapshot_json` + `quoted_total_inr`, and keeps status strictly `Proposal Generated` or `Awaiting Customer Confirmation` (`Not Paid`).
- **Receipt Guard (`get_event_receipt`):** Resolves effective payment status; if `pay_status != "Paid"`, immediately aborts with **`HTTP 409`** (`"Payment Receipt cannot be generated while payment status is Not Paid or Failed"`). Never creates duplicate bookings or fake transactions.
- **Atomic Unpaid Trip Save (`create_unpaid_booking_with_event`):** Supports "Save Trip to Events (Unpaid Proposal)" from Book a Flight: enforces `demo_payment_status == "Not Paid"`, checks `idempotency_key`, calls `verify_prediction_integrity()`, computes `Decimal` pricing, and atomically creates **1 Event + 1 `FlightBooking`** pointing to `event.id`.

### C. `booking_service.py` (Server Pricing, QR Payloads & Razorpay Verification)
- **Server-Side Pricing Authority (`_compute_verified_pricing`):** Recomputes base fare (`unit_fare * ticket_count`), percentage/fixed discounts (`PER_PASSENGER` or `ENTIRE_GROUP`), clamping, and `final_amount_inr` using `Decimal.quantize(..., ROUND_HALF_UP)`.
- **Compact Offline-Scannable QR Hash (`_build_qr_payload`):** Generates `SB|{booking_ref}|{status_short}|INR{amount:.2f}|{sha256_10char}` (`<= 78` bytes for Version 4-L pure-JS QR rendering).
- **Gateway Flexibility (`initiate_booking_payment` & `verify_booking_payment`):** Checks `PaymentGatewaySettings.is_razorpay_configured`. When configured, calls `https://api.razorpay.com/v1/orders` and verifies returned signatures via `hmac.compare_digest(expected_hmac_sha256, provider_signature)`. When unconfigured, records `Provider Unconfigured` cleanly without inventing fake transaction IDs.

### D. `catboost_service.py` (ML Proxy, History & Price Integrity Guard)
- Proxies `/health`, `/model-info`, `/predict` over `httpx.AsyncClient` (`45s` timeout).
- Hydrates `_prediction_history` (max 150) lazily from TiDB `AppSetting('catboost_prediction_history')` AND `event_plan_meta_*` records so history survives server restarts.
- `verify_prediction_integrity()` checks saved prediction `PRED-xxxxxxxx` fields (`source_city`, `destination_city`, `airline`, `flight`, `departure_time`, `arrival_time`, `class`, `stops`, `departure_date`, `duration`, and `predicted_price` within `₹0.05` tolerance), blocking price tampering on bookings (`HTTP 422`).

### E. `settings_notifications_service.py` (Settings Store & Rule Alert Engine)
- Maintains validated JSON settings under `AppSetting('app_settings_default')`.
- `sync_rule_notifications()` runs with a 20-second cooldown (`_NOTIFICATION_SYNC_COOLDOWN_SECONDS`) scanning upcoming events (`<=14` days reminder, `<=3` days imminent departure) and budget thresholds (`75%` warning, `90%` critical, `>100%` overspent), using `mysql_insert(...).on_duplicate_key_update()` on `dedupe_key` so existing read/deleted alert states are respected without alert spam.
