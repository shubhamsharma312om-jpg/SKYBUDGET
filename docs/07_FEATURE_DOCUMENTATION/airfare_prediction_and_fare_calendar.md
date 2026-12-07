# Features: AI Fare Estimator & Fare Calendar

Covers `/fare-estimator` (`FareEstimatorPage.jsx`) and `/price-calendar` (`PriceCalendarPage.jsx`).

---

## Feature 1: AI Fare Estimator (`/fare-estimator`)

### A. Feature Introduction
SKYBUDGET's flagship ML workbench allowing travel planners to obtain instant INR ticket predictions from the deployed **CatBoost Regressor** model, compare fares across carriers/dates/routes, examine feature explainability, and launch directly into `"Plan This Trip"` (`/events/planning`) or `"Book a Flight"` (`/booking`).

### B. Why It Is Needed
Event coordinators need fast pre-booking price guidance across carrier/timing/lead-time combinations before preparing corporate event budgets or quotations.

### C. Intended User
Travel Coordinators, Event Managers, and Corporate Travellers.

### D. Step-by-Step User Workflow
1. Navigate to **AI Fare Estimator** (`/fare-estimator`). Wait for live CatBoost status badge (`Connected` via `/api/fare/health`).
2. Choose **Source City**, **Destination City**, **Booking Date**, and **Departure Date** (with convenient `+15d` default or swap button).
3. Optionally expand **Advanced Flight Preferences** (`Airline`, `Departure Slot`, `Arrival Slot`, `Stops`, `Travel Class`, `Duration Hours`, `Flight Code`). Defaults inherit cleanly from Settings (`travelPreferences`).
4. Click **Predict Airfare** (`POST /api/fare/predict`).
5. Review `FareResultCard.jsx` showing predicted INR fare, lead days (`days_left`), prediction ID (`PRED-xxxxxxxx`), PDF export (`farePredictionReportPdf.js`), and handoff buttons: **"Plan This Trip"** or **"Book a Flight"**.
6. Explore expandable intelligence cards below the result: Airline Comparison (6 carriers), Historical Fare Intelligence, Fare Outlook (`1–49` days), Alternative Date Finder (`±3` days), Alternative Routes Comparison, and Feature Explainability.

### E. User Inputs
10 validated inputs matching `CatBoostFlightInput`: `source_city`, `destination_city`, `booking_date`, `departure_date` (derives `days_left`), `airline`, `departure_time`, `arrival_time`, `stops`, `class`, `duration`, `flight`.

### F. Validation
- `source_city !== destination_city`
- `1 <= days_left <= 49` (`calculateDaysLeft(bookingDate, departureDate)`)
- `0 < duration <= 48`
- Non-blank `flight` code (`1–32` chars).

### G. Frontend Implementation
- **Page:** `src/modules/shubham/fare-estimator/FareEstimatorPage.jsx`
- **Helpers & Engine:** `fareEstimatorDefaults.js`, `fareIntelligenceEngine.js`, `farePredictionReportPdf.js`
- **Components:** `FareResultCard.jsx`, `AirlineComparisonSection.jsx`, `HistoricalFareIntelligenceSection.jsx`, `FareOutlookSection.jsx`, `AlternativeDateFinderSection.jsx`, `AlternativeRoutesSection.jsx`, `FareExplainabilitySection.jsx`, `CollapsibleIntelligenceSection.jsx`
- **Service:** `src/services/predictionService.js`.

### H. Backend Implementation
`backend/app/api/fare.py` -> `catboost_service.py` (`fetch_catboost_health`, `fetch_catboost_model_info`, `request_catboost_prediction`, `get_prediction_history`).

### I. Database Interaction
Primary predictions (`record_history=True`) append a `PRED-xxxxxxxx` record to `_prediction_history` (max 150) and upsert `AppSetting(setting_key='catboost_prediction_history')` in TiDB. Comparison sub-queries pass `record_history=false` so comparison matrices do not clutter prediction history.

### J. Business Logic & Calculations
- Lead days: `days_left = round((depUtc - bookUtc) / 86400000)`.
- Canonical caching & concurrency (`MAX_CONCURRENT_PREDICTIONS = 2`) protect upstream Render capacity.
- Hand-off builders (`buildPlannerPredictionContext`, `buildBookingContextFromPrediction`) freeze immutable snapshots in memory so downstream modules preserve exact inputs + `prediction_id`.

### K. Output
INR predicted ticket fare + model metadata + comparative carrier/date/route analytics + downloadable PDF report + zero-retyping workflow transitions.

### L. Error Handling
Cold-start timeouts (`504`) show clear retry guidance (`30–45s`); unreachable upstream (`503`) disables prediction submission without displaying fabricated fallback prices.

### M. Dependencies
`predictionService.js`, `settingsService.js`, `bookingUtils.js`, `predictionContext.js`.

### N. Practical Example
Delhi (`DEL`) -> Mumbai (`BOM`), Booking `2026-12-07`, Departure `2026-12-22` (`days_left = 15`), `Vistara`, `UK-955`, `Morning` -> `Afternoon`, `zero` stops, `Economy`, `2.25` hrs -> FastAPI forwards 10 fields -> CatBoost returns e.g. `₹6,428.50` -> Airline Comparison shows IndiGo/Air India/SpiceJet side-by-side (`2` requests at a time).

---

## Feature 2: Fare Calendar (`/price-calendar`)

### A–C. Overview, Need & User
Interactive day-by-day fare grid (`PriceCalendarPage.jsx`) helping travel coordinators spot cheaper travel dates across the 49-day CatBoost horizon and review saved predictions.

### D–N. Workflow & Architecture
- **Inputs:** Route (`source_city`, `destination_city`), carrier/class/stops defaults, month selector, clicked calendar date.
- **Implementation:** `PriceCalendarPage.jsx`, `FareCalendarGrid.jsx`, `FareComparisonPanel.jsx`, `SelectedDateDetailsCard.jsx`, `SavedPredictionsSection.jsx`, `fareCalendarUtils.js`.
- **Service Calls:** Queries `predictAirfare(..., { recordHistory: false, useCache: true })` per selectable calendar day (bounded by 2 concurrent workers) + `fetchPredictionHistory()`.
- **Output:** Color-coded calendar heatmap showing cheapest vs peak predicted INR dates, selected-day detail card, and saved TiDB history inspection.
