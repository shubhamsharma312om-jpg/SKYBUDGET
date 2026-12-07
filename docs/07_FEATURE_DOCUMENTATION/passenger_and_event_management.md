# Features: Passenger Management & Event Management (Including 5-Step Event Planner)

Covers `/travellers`, `/travellers/manifest`, `/travellers/assignments`, `/events`, `/events/workspace`, and `/events/planning`.

---

## Feature 1: Passenger / Traveller Management (`/travellers`, `/travellers/manifest`, `/travellers/assignments`)

### A–C. Overview, Need & User
Centralized traveller directory, event-wise roster view, and assignment manager (`TravellersPage.jsx`, `TravellerManifestPage.jsx`, `TravelAssignmentsPage.jsx`) for Travel Coordinators and Event Managers.

### D–F. Workflow, Inputs & Validation
1. Open `/travellers`, inspect `PassengerMetricsSection` and search/filter by preferred airline, class (`Economy`/`Business`), or event participation.
2. Click **Add Traveller** (`PassengerFormModal`): enter `full_name` (required), optional `email`, `phone` (`7–15` digits), `gender`, `date_of_birth` (`1900-01-01` to today), `preferred_airline`, `preferred_class`.
3. Backend (`_check_passenger_duplicates`) prevents duplicate emails or phone numbers (`HTTP 409`).
4. View passenger trip participation & individual budgets/expenses via `PassengerProfileModal`, manage multi-passenger event assignments on `/travellers/assignments`, or inspect consolidated manifests on `/travellers/manifest`.

### G–I. Frontend, Backend & DB
- **Frontend:** `src/modules/sai/travellers/*`, `sai/traveller-manifest/TravellerManifestPage.jsx`, `sai/travel-assignments/TravelAssignmentsPage.jsx`, `services/travelApiService.js`.
- **Backend:** `backend/app/api/passengers.py`, `backend/app/api/events.py` (`/passengers`), `travel_service.py`.
- **Tables:** `passengers` (`P{id:04d}`), `event_passengers` (`CASCADE`), read-joins on `budgets` and `expenses`.

### J–N. Logic, Output & Example
`list_passengers()` computes each passenger's assigned events count, individual allocated budget, and total personal/event expenses cleanly in bulk queries. Deleting a passenger cascades manifest links cleanly while setting `passenger_id = NULL` on financial rows to preserve accounting audit history.

---

## Feature 2: Event Directory (`/events`) & Workspace (`/events/workspace`)

### A–C. Overview, Need & User
Tracks all `INDIVIDUAL` and `GROUP` corporate trips from initial planning through completion/settlement (`EventsPage.jsx`, `EventWorkspacePage.jsx`) for Event Managers.

### D–N. Workflow, Synchronization & Implementation
- **Views:** Table Directory view + `EventCalendarView.jsx` toggle + KPI strip (`EventMetricsSection.jsx`).
- **Key Actions per Event:**
  - **View Details (`EventDetailsModal`):** Displays route, manifest, linked budget utilization, planner fare metadata, payment status badge (`Paid` / `Not Paid` / `Failed` / `Not Set`), and embedded actions for **Customer Proposals** and **Official Receipt** (`GET /api/events/{id}/receipt` — strictly locked until `Paid`).
  - **Edit Event (`EventFormModal`):** Updates details, canonical status (`Planned`, `Confirmed`, `Ongoing`, `Completed`, `Cancelled`), AND `payment_status` (`Paid` / `Not Paid` / `Failed`) + `payment_method`. Updating `payment_status` invokes `apply_event_payment_update_in_tx()` so any linked `FlightBooking` and `EventProposal` stay synchronized without duplicate rows!
  - **Manage Manifest / Delete:** Add/remove attendees or delete cancelled trips (`EventDeleteModal`).

---

## Feature 3: 5-Step Event Planner (`/events/planning`)

### A–C. Overview, Need & User
Guided transactional wizard (`EventPlanningPage.jsx`) allowing managers to assemble a complete event, predict CatBoost fares, attach attendees, price discounts, allocate budgets across 7 categories, generate an initial quotation/proposal, or confirm booking in one atomic workflow.

### D. Step-by-Step User Workflow (`PLANNER_STEPS` in `predictionContext.js`)
1. **Step 1 — Event Details:** Select `INDIVIDUAL` or `GROUP`, event name, type, organizer, `source_city`, `destination_city`, dates, airline/timing/stops/class, and ticket quantity. Auto-triggers `useAutoCatBoostPrediction` (or accepts transient context handed off from `/fare-estimator`).
2. **Step 2 — Passengers (`PlannerPassengersStep`):** Select existing passengers from TiDB, create new ones inline (`PassengerFormModal`), or manage seat details (`PlannerPassengerDetailsModal`).
3. **Step 3 — Fare Summary (`PlannerFareSummaryStep` & `fareSummaryUtils.js`):** Toggle between **CatBoost Predicted Fare** or manual user override, apply `PERCENTAGE` (`0–100%`) or `FIXED_INR` discount (`PER_PASSENGER` or `ENTIRE_GROUP`), add optional charges, review exact group total & per-passenger average.
4. **Step 4 — Budget Overview (`PlannerBudgetOverviewStep` & `budgetPlannerUtils.js`):** Define total planned event budget and split across 7 transparent INR categories (`Airfare`, `Accommodation`, `Food & Dining`, `Local Transportation`, `Visa & Documentation`, `Travel Insurance`, `Other Planned Expenses`).
5. **Step 5 — Payment & Receipt (`PlannerReviewAndSaveStep`):** Review full preliminary summary (`PlannerPreliminaryReviewCard`), set `payment_status` (`Not Paid`, `Paid`, etc.), persist atomically via `POST /api/events` (plus `POST /api/bookings` if booking confirmed), open **Event Quotation (`EventQuotationModal`)** or **Customer Proposal Modal (`CustomerProposalModal`)**, and view/download Receipt once `Paid`.

### F–M. Validation & Backend Persistence
- Validates `EventCreate`, discount math, and non-negative budget fields.
- Single transaction in `travel_service.create_event()` writes `events`, inline `passengers`, `event_passengers`, `budgets`, and `AppSetting('event_plan_meta_<event_id>')` cleanly — rolling back completely if any step fails.
