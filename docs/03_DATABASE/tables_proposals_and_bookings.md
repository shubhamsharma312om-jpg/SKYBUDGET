# Proposals & Bookings Tables Reference (3 Tables)

Source model files: `backend/app/models/travel.py` (`EventProposal`) and `backend/app/models/booking.py` (`FlightBooking`, `BookingPayment`).

---

## 8. `event_proposals`
**Purpose:** Stores versioned, immutable customer quotation proposals attached to an `Event`, tracking proposal template styling, client contact details, validity dates, and quoted totals without touching payment status prematurely.  
**Primary Key:** `id` · **Unique:** `proposal_ref` (`SKY-PRP-YYYYMMDD-EVTxxxx-V1`, `V2`, ...).  
**Indexes:** `ix_event_proposals_event_id`, `ix_event_proposals_status`, `booking_id`.

| Column | SQL Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | `BigInteger` | `NO` | `AUTO_INCREMENT` | Surrogate PK |
| `proposal_ref` | `String(48)` | `NO` | — | Unique human-readable reference + version |
| `event_id` | `BigInteger` | `NO` | — | FK -> `events.id` (`ON DELETE CASCADE`) |
| `booking_id` | `BigInteger` | `YES` | `NULL` | Linked `flight_bookings.id` if present |
| `version` | `Integer` | `NO` | `1` | Monotonic version per event |
| `template_key` | `String(32)` | `NO` | `'EXECUTIVE'` | `'EXECUTIVE'`, `'PREMIUM_TRAVEL'`, or `'VIBRANT_JOURNEY'` |
| `customer_name`, `customer_email`, `customer_phone` | `String` | `NO`/`YES` | — | Client recipient details |
| `personal_message` | `Text` | `YES` | `NULL` | Executive cover note |
| `valid_until` | `Date` | `YES` | `NULL` | Offer expiration date |
| `terms_and_conditions` | `Text` | `YES` | `NULL` | Proposal legal/planning terms |
| `proposal_status` | `String(48)` | `NO` | `'Proposal Generated'` | `'Proposal Generated'`, `'Awaiting Customer Confirmation'`, `'Confirmed / Paid'` |
| `quoted_total_inr` | `Numeric(14,2)` | `NO` | `0.00` | Quoted grand total at snapshot time |
| `snapshot_json` | `Text` | `NO` | — | Immutable frozen JSON snapshot (flight, roster, fare breakdown, totals) |
| `created_at`, `updated_at` | `DateTime` | `NO` | `now()` | Timestamps |

**API Accessors:** `GET/POST /api/events/{event_id}/proposals`, `PATCH /api/events/{event_id}/proposals/{proposal_id}`.

---

## 9. `flight_bookings`
**Purpose:** Persisted flight reservations (direct or linked to an `Event`), locking in server-verified CatBoost unit fares, discount calculations, seat preferences, passenger manifests, payment state, and SHA-256 QR payload hashes.  
**Primary Key:** `id` · **Unique Keys:** `booking_ref` (`SKY-BK-00001`), `idempotency_key`.  
**Indexes:** `booking_status`, `payment_status`, `departure_date`, `created_at`.

| Column Group | Columns | Purpose & Integrity Guarantee |
|---|---|---|
| **Identity & Idempotency** | `id`, `booking_ref`, `idempotency_key` | Safe retry handling; duplicate double-clicks return existing booking cleanly |
| **Lifecycle Status** | `booking_status`, `payment_status`, `travel_type` | Booking: `Draft`, `Pending Payment`, `Payment Failed`, `Confirmed`, `Cancelled`. Payment: `Unpaid`/`Not Paid`, `Pending Verification`, `Provider Unconfigured`, `Paid`, `Verified Paid`, `Failed` |
| **Organizer & Event Link** | `organizer_name`, `organizer_email`, `organizer_phone`, `event_id` (FK `SET NULL`) | Connects booking cleanly to `events` for synchronized proposal/receipt state |
| **Route & Schedule** | `source_city`, `destination_city`, `departure_date`, `return_date`, `airline`, `flight_number`, `travel_class`, `departure_time`, `arrival_time`, `stops`, `duration_hours` | Full 10-feature aviation snapshot |
| **Seats & Roster** | `ticket_count` (`1–500`), `seat_preferences_json`, `passenger_details_json` | Stores seat selections (`3A`, `3B`) validated against `ticket_count` |
| **Server Pricing Math** | `predicted_fare_per_ticket`, `unit_fare_inr`, `fare_source_type` (`CATBOOST_PREDICTED`/`USER_ENTERED`), `base_fare_total_inr`, `discount_type`, `discount_scope`, `discount_input_value`, `discount_amount_inr`, `additional_charges_inr`, `additional_charges_note`, `final_amount_inr`, `currency` (`INR`) | Computed strictly server-side using `Decimal` `ROUND_HALF_UP` |
| **Payment & Verification** | `payment_provider`, `payment_order_ref`, `payment_txn_ref`, `payment_verified_at`, `qr_payload_hash`, `prediction_snapshot_json`, `notes` | Stores Razorpay order/payment IDs & compact `<=78` byte QR payload hash (`SB\|SKY-BK-00001\|CNF\|INR...\|HASH10`) |

**API Accessors:** `/api/bookings/*`, `/api/bookings/unpaid-with-event`, `/api/events/{event_id}/receipt`.

---

## 10. `booking_payments`
**Purpose:** Append-style audit trail of every payment attempt (`Provider Unconfigured`, `Pending Payment`, `Payment Failed`, `Verified`) linked to a `FlightBooking`.  
**Primary Key:** `id` · **Unique:** `idempotency_key` · **Foreign Key:** `booking_id -> flight_bookings.id` (`ON DELETE CASCADE`).

| Column | SQL Type | Null | Notes |
|---|---|---|---|
| `id` | `BigInteger` | `NO` | Audit record ID |
| `booking_id` | `BigInteger` | `NO` | Parent `flight_bookings.id` |
| `idempotency_key` | `String(96)` | `YES` | Prevents duplicate Razorpay order creation |
| `provider` | `String(40)` | `NO` | `'razorpay'`, `'unconfigured'`, etc. |
| `status` | `String(32)` | `NO` | `'Provider Unconfigured'`, `'Pending Payment'`, `'Payment Failed'`, `'Verified'` |
| `amount_inr`, `currency` | `Numeric(14,2)`, `String(10)` | `NO` | Exact payable INR total |
| `provider_order_id`, `provider_payment_id` | `String(100)` | `YES` | Gateway references |
| `failure_reason`, `verification_metadata_json` | `String(500)`, `Text` | `YES` | Diagnostic error reason or verification timestamp |
| `created_at`, `updated_at` | `DateTime` | `NO` | Timestamps |
