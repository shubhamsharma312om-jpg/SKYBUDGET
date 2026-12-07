# Features: Intelligent Day-Wise Itinerary & Vector PDF Reports

Covers **Phase 10 Day-Wise Itinerary Planner** (`JourneyTimelineSection.jsx`, `itineraryBuilderService.js`) and all **Vector PDF 1.4 Report Generators** across the SKYBUDGET platform.

---

## Feature 1: Intelligent Day-Wise Itinerary (`/india-explorer/journey-planner`)

### A–C. Overview, Need & User
Transforms validated multi-city dates, CatBoost flights, routed sightseeing stops, verified opening hours, hospitality assumptions, and road costs into a chronological day-by-day interactive schedule (`Day 1`, `Day 2`, ...) for family and group trip planners.

### D. Interactive Controls Inside Each Day Card (`JourneyTimelineSection.jsx`)
1. **Per-Day Header & Expenditure Strip:** Displays Day number, formatted date (`Unscheduled` fallback if missing), city path, active road km + duration, and **Est. Day Cost** broken down into `Airfare`, `Lodging Night`, `Food`, `Local Transport`, and `Entry Tickets` (showing a `Partial` badge whenever any leg/route/ticket is unpriced).
2. **Smart Daily Advisory Warnings (`day.warnings`):**
   - **Overloaded Day (`> 510` min):** Triggered when daily driving + sightseeing exceeds 8.5 hours (`amber` warning).
   - **Insufficient Time Window:** When single-day active time exceeds the city's `availableHours`.
   - **Opening Hours Conflicts:** Surfaces `OUTSIDE_HOURS` / `CLOSED_TODAY` warnings vs `UNVERIFIED_HOURS` info notices from Google Places.
   - **Same-Day Transfer & Missing Airfare Alerts:** Propagates tight layover warnings cleanly onto that exact calendar day.
3. **Interactive Timeline Events:**
   - `JOURNEY_START`, `FLIGHT_LEG` (clearly labeled `(Assumed planning slot)` with CatBoost fare), `MEAL_BREAK` (`08:00 AM` Breakfast on multi-day stays & `45m` Lunch insertion between `12:20 PM – 02:00 PM`), `CITY_SIGHTSEEING` / `CITY_SIGHTSEEING_PENDING`, and `REST_PERIOD` (`Hotel Stay & Overnight Rest · Not a live hotel booking`).
   - Inline toolbar inside `CITY_SIGHTSEEING`: **Start Time** dropdown (`08:00 AM–02:00 PM`), **Pace** selector (`Compact`, `Balanced`, `Relaxed`), **Recalculate** button (re-runs Google Routes v2 / OSRM), **Auto-Spread (`Nd`)** button (`computeAutoDayOffsetsForCity` spreading stops across multi-day stays up to `~420` min/day), per-stop **Stay Day `< / >`** mover, **Remove** stop button, **Add / Edit Attractions** scroll-to shortcut, and **Show on Map** zoom trigger (`focusCityRequest` in `MultiCityJourneyMap.jsx`).

---

## Feature 2: Platform-Wide Vector PDF 1.4 Generators

Unlike fragile `window.print()` screenshots, SKYBUDGET builds clean **multi-page PDF 1.4 vector byte streams** (`Blob` downloads + printable previews) using pure JavaScript across **five modules** (`Helvetica` / `Helvetica-Bold` Type1 fonts with automatic pagination & footer numbering):

| Module | File Path | Generated Document Contents |
|---|---|---|
| **1. Complete Multi-City Journey Report** | `src/modules/journey-planner/services/journeyBudgetReportPdf.js` | 8+ structured sections: Journey Overview, Grand Total & Budget Health Banner, Category Breakdown Table, CatBoost Airfare Legs, City-Wise Hospitality/Transport/Ticket Comparison, Alternative Scenarios (`Budget`/`Standard`/`Premium`), **Section 8 Day-by-Day Intelligent Itinerary Summary**, and Planning Disclaimer Box. |
| **2. Customer Event Proposal PDF** | `src/modules/proposals/proposalPdfGenerator.js` | Styled branded client quotation rendered dynamically in the chosen template palette (`EXECUTIVE`, `PREMIUM_TRAVEL`, `VIBRANT_JOURNEY`), listing proposal ref/version, validity date, passenger roster, flight schedule, itemized INR investment summary, cover message, T&C, and `Not Paid` notice. |
| **3. Flight Booking Receipt PDF** | `src/modules/shubham/booking/receiptExport.js` | Official booking/payment confirmation receipt (`SKY-RCP-xxxxx`), itemized pricing + discount breakdown, Razorpay/payment audit reference, passenger seat table, and verification QR payload hash. |
| **4. AI Fare Prediction PDF** | `src/modules/shubham/fare-estimator/farePredictionReportPdf.js` | Single-route CatBoost prediction certificate showing all 10 input features, predicted INR fare, `PRED-xxxxxxxx` ID, model metadata, and `AI Predicted Fare – Not a Live Ticket Price` disclaimer. |
| **5. Operational Financial & Audit Reports** | `src/modules/vishwa/reports/reportExports.js` & `financialAnalyticsUtils.js` | Exportable `.pdf` (vector tables & KPIs), `.xlsx` (multi-sheet SheetJS workbooks), and `.csv` (UTF-8 BOM spreadsheets) across Executive, Event, Passenger, Budget, Expense, and AI Prediction cohorts. |
