# Features: Flight Booking Management & Customer Proposals

Covers `/booking` (`BookingFlowPage.jsx`), `/my-bookings` (`MyBookingsPage.jsx`), and `src/modules/proposals/*`.

---

## Feature 1: Flight Booking Workflow (`/booking`) & My Bookings (`/my-bookings`)

### A. Feature Introduction
Complete flight booking engine supporting individual or bulk group reservations (up to `500` tickets), interactive 3-3 cabin seat preference selection (`CabinSeatMap.jsx`), CatBoost price-integrity enforcement, server-side payment verification (Razorpay Orders + HMAC-SHA256 or transparent Demo Settlement mode), QR boarding/verification badges, and printable PDF receipts (`receiptExport.js`).

### B. Why It Is Needed
Event managers frequently move from AI price estimation directly into formalizing passenger seat preferences, group fare totals, and payment audit trails—or saving an unpaid trip to Events until the corporate client pays.

### C. Intended User
Travel Coordinators, Event Managers, and Individual Corporate Travellers.

### D–F. Step-by-Step Workflow, Inputs & Validation
1. **Launch:** Open `/booking` directly or via **"Book a Flight"** from `/fare-estimator` (carries `prediction_id` snapshot in `bookingUtils.js`).
2. **Section 1 — Trip & Tickets:** Choose `INDIVIDUAL` or `GROUP`, cities, dates, airline/flight/slot/class, organizer contact details (`organizer_name`, email regex, phone), `ticket_count` (`1–500`), and per-passenger names.
3. **Section 2 — Seat Preferences (`CabinSeatMap.jsx`):** Dynamically expands 3-3 grid rows (`A–F`) starting at 16 rows (`96` seats) and growing automatically to fit up to `500` tickets (`buildSeatPreferenceGrid`), highlighting exit rows (`row 8 / 18`) and Window/Aisle/Middle positions. Enforces `seatPreferences.length <= ticketCount` with no duplicates.
4. **Section 3 — Fare Summary & Checkout:** Review CatBoost unit fare, optional discounts (`NONE`, `PERCENTAGE`, `FIXED_INR` scoped `PER_PASSENGER` or `ENTIRE_GROUP`), and additional charges.
   - **Action A — Standard Booking / Draft / Paid Checkout:** Calls `POST /api/bookings` (using `crypto.randomUUID()` idempotency key). If Razorpay is configured (`payment_configured: true`), opens checkout via `/payments/initiate` -> `/payments/verify`. If in Demo mode (`payment_configured: false`), respects authorized status selection (`Not Paid` / `Paid` / `Failed`) clearly labeled `"Demonstration payment mode active"`.
   - **Action B — "Save Trip to Events (Unpaid Proposal)":** Calls `POST /api/bookings/unpaid-with-event`, atomically persisting **one** `Event` + **one** unpaid `FlightBooking` (`payment_status='Not Paid'`) so no duplicate event is created and no premature paid receipt is issued!
5. **Manage Existing Bookings (`/my-bookings`):** Search (`search`), filter (`booking_status`, `payment_status`, `travel_type`), paginate (`page`, `page_size=12`), inspect payment audit history (`booking_payments`), update statuses (`PATCH /api/bookings/{id}`), initiate/verify payment, delete unpaid/cancelled records (`DELETE /api/bookings/{id}`), or export PDF receipts (`BookingReceipt.jsx`).

### G–I. Implementation, Backend & DB Tables
- **Frontend:** `BookingFlowPage.jsx`, `MyBookingsPage.jsx`, `CabinSeatMap.jsx`, `BookingQrCode.jsx`, `BookingReceipt.jsx`, `bookingUtils.js`, `receiptExport.js`, `src/services/bookingsService.js`.
- **Backend:** `backend/app/api/bookings.py`, `backend/app/api/proposals.py`, `booking_service.py`, `proposal_service.py`.
- **Tables:** `flight_bookings`, `booking_payments`, `events` (via `event_id` FK), `app_settings`.

### J–N. Server Math, Integrity Guard & QR Output
- Server recomputes `final_amount_inr` via `Decimal` `ROUND_HALF_UP` and validates `CATBOOST_PREDICTED` payloads via `verify_prediction_integrity()` (`±₹0.05`).
- Generates compact SHA-256 verification hash `SB|SKY-BK-00001|CNF|INR...|DIGEST10` (`<= 78` bytes) rendered client-side in `BookingQrCode.jsx`.
- Attempting to delete a `Verified Paid` + `Confirmed` booking raises `HTTP 409`.

---

## Feature 2: Versioned Customer Proposals & Receipts (`src/modules/proposals/`)

### A–C. Overview, Need & User
Generates client-facing travel quotation documents directly tied to an `Event` (`CustomerProposalWorkspace.jsx`, `CustomerProposalModal.jsx`) so Event Managers can send branded quotes, track revisions (`V1`, `V2`, ...), and prevent unpaid proposals from ever masquerading as paid receipts.

### D–N. Workflow, Templates & Strict Receipt Gating
1. Open from `EventsPage` (`EventDetailsModal`), `EventPlanningPage`, or `BookingFlowPage` (for an event-linked unpaid booking).
2. Customize recipient (`customer_name`, email, phone), cover message (`buildDefaultPersonalMessage`), `valid_until`, T&C (`DEFAULT_PROPOSAL_TERMS`), and choose one of 3 visual templates (`proposalTemplates.js`):
   - **`EXECUTIVE`** — Navy (`#0F2342`), Brushed Gold (`#C89B3C`) corporate formal stationery.
   - **`PREMIUM_TRAVEL`** — Teal (`#0D9488`) & Ocean Blue (`#0369A1`) luxury concierge layout.
   - **`VIBRANT_JOURNEY`** — Coral (`#E11D48`), Amber (`#F59E0B`) & Indigo (`#312E81`) modern travel editorial.
3. Click **Generate Proposal** (`POST /api/events/{event_id}/proposals`): freezes flight schedule, passenger roster, itemized fare breakdown, and `quoted_total_inr` inside `event_proposals.snapshot_json` (`SKY-PRP-YYYYMMDD-EVTxxxx-V1`). Payment status remains **`Not Paid`**.
4. Export Proposal PDF (`proposalPdfGenerator.js`) cleanly showing watermark/notice that payment is not yet settled.
5. **Transition to Paid & Receipt Generation:** Once the customer confirms and settles payment, the manager edits the Event (`payment_status = "Paid"`) or completes booking payment verification. `apply_event_payment_update_in_tx()` upgrades linked proposals to `Confirmed / Paid` and promotes `Planned` events to `Confirmed`, unlocking `GET /api/events/{event_id}/receipt` (which previously rejected unpaid requests with `HTTP 409`).
