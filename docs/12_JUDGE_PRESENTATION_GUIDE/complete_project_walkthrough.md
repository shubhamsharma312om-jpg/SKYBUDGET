# Complete Project Walkthrough — Live Judge Demonstration Script

Use this practical step-by-step demonstration script when presenting SKYBUDGET live in the browser (`http://localhost:3000`) from Executive Dashboard to Final PDF Outputs. Every route, sidebar label, button name, and output matches the actual implemented application.

---

## Part 1 – Introduction (1 Minute)
- **What to Say:**  
  *"Welcome to **SKYBUDGET** — Plan Events. Predict Airfare. Control Travel Budgets. Corporate event managers struggle with three fragmented problems: unpredictable Indian domestic airfares, scattered spreadsheets for delegates and expenses, and surprise budget overruns across flights, lodging, dining, and ground transit. SKYBUDGET unifies **event & financial operations** persisted on TiDB Cloud Serverless, **ML airfare predictions** via an independently deployed CatBoost 7000 microservice, **customer proposals & payment receipts**, and an **intelligent 6-city Explorer & Multi-City Journey Planner**."*
- **Key Distinction to Mention:**  
  Point out to judges that SKYBUDGET separates **Primary Event & Financial Operations** (persisted in TiDB Cloud) from **Smart India Explorer & Multi-City Journey Planning** (session-based planning tools).

---

## Part 2 – Executive Dashboard (`/`)
- **What to Click:** Start on **Overview -> Dashboard** (`/`).
- **What to Show & Say:**
  - Point to the Hero KPI cards (`Total Events`, `Travellers`, `Allocated Budget`, `Actual Spent`, `Budget Utilization %`), the **TiDB Cloud Health** pill (`SELECT 1` over TLS), and the **CatBoost ML Health** indicator (`/api/fare/health`).
  - Toggle the date range filter dropdown (`Next 30 Days` -> `All Dates`) and click Refresh.
  - Scroll briefly to **Financial Overview**, **Upcoming Events**, **Travel Timeline**, and **Recent Activities** (merging DB audits + CatBoost prediction logs).
- **Technical Concept Demonstrated:** Stale-While-Revalidate caching (`dataCacheService.js`) + single-endpoint FastAPI SQL aggregation (`GET /api/dashboard/summary`).

---

## Part 3 – Operational Workflow: Travellers, Events, Budgets & Expenses
1. **Travellers Directory (`Travel Operations -> Travellers` at `/travellers`):**
   - Click **Add Traveller**, enter `Name`, valid `Email`, 10-digit `Phone`, `Preferred Airline` (`Indigo`), and `Preferred Class` (`Economy`), then Save (`POST /api/passengers`).
   - Show the auto-generated `P00xx` passenger code and duplicate email/phone guard (`HTTP 409` protection).
   - Point out the sibling tabs: **Manifest** (`/travellers/manifest`) and **Assignments** (`/travellers/assignments`).
2. **Financial Control (`Financial Management` at `/financial-management` & `/analytics/expenditure`):**
   - Open **Financial Management** -> inspect Budget Utilization Charts & Event/Passenger performance tables.
   - Click **Log Expense** (or switch to Expenditure Analysis `/analytics/expenditure`), record a `Flight Tickets` or `Accommodation` invoice against an event budget, and notice the real-time utilization % update (`<75%` On Track, `75–89.9%` Warning, `90–100%` Critical, `>100%` Overspent).
3. **Automated Notifications (`System -> Notifications` at `/notifications`):**
   - Show rule-synced alerts triggered automatically for threshold breaches (`75%`/`90%`/`100%`) and upcoming event departures (`<=14 days` / `<=3 days`).
4. **Reports (`Reporting -> Reports` at `/reports`):**
   - Select **Executive Summary** or **Budget Reports**, preview live filtered rows, and point out one-click **PDF**, **Excel (.xlsx)**, and **CSV** exports.
5. **Settings & Live Architecture Proof (`System -> Settings` at `/settings`):**
   - Scroll to the **System Diagnostics** cards proving live `/api/health`, `/api/database/health` (`TLS Verified`), and `/api/fare/model-info` connectivity.

---

## Part 4 – AI Airfare Prediction Demonstration (`/fare-estimator` & `/price-calendar`)
- **What to Click:** Click **Fare Intelligence -> AI Fare Estimator** (`/fare-estimator`).
- **What to Enter:**
  - `Source City`: `Delhi` · `Destination City`: `Mumbai`
  - `Booking Date`: Today · `Departure Date`: +15 days (`days_left = 15`)
  - Expand **Advanced Flight Preferences**: `Vistara`, `Morning` departure, `Afternoon` arrival, `Non-stop (zero)`, `Economy`, `2.25` hrs.
  - Click **Predict Airfare**.
- **What Judges Observe:**
  - Live INR prediction inside `FareResultCard.jsx` (`AI Predicted Fare – Not a Live Ticket Price`), signed `PRED-xxxxxxxx` reference stored in TiDB `app_settings`, PDF certificate download, plus **Airline Comparison (6 carriers)**, **Alternative Dates (`±3` days)**, **Alternative Routes**, and **Feature Explainability**.
  - Explain how `predictionService.js` caps concurrency at `2` calls and routes strictly through FastAPI (`/api/fare/predict`) to the Render CatBoost microservice (`45s` timeout protecting cold starts).

---

## Part 5 – Event Planner, Customer Proposals & Booking / Receipt Gating
1. **From Estimator -> Plan This Trip OR Direct Booking:**
   - Option A (Planner): Click **"Plan This Trip"** on `FareResultCard` -> opens `/events/planning` (5-step wizard: `Event Details -> Passengers -> Fare Summary -> Budget Overview -> Payment & Receipt`). Walk through Steps 1–4 setting discounts (`Percentage` or `Fixed INR`) and 7-category event budgets, then Save Event (`POST /api/events`).
   - Option B (Booking + Unpaid Proposal): Click **"Book a Flight"** (`/booking`), select `5` tickets, pick seats on the **interactive 3-3 `CabinSeatMap`** (`1A`, `1B`...), review verified pricing, and click **"Save Trip to Events (Unpaid Proposal)"** (`POST /api/bookings/unpaid-with-event`).
- **Crucial Integrity Demonstration for Judges:**
  - Go to **Travel Operations -> Events** (`/events`), inspect the newly saved event (**Notice:** exactly ONE event created, status `Planned`, Payment Status `Not Paid`, Receipt button disabled/blocked with `HTTP 409` if unpaid!).
  - Open the event's **Proposals** modal (`CustomerProposalWorkspace`), switch between the 3 stationery templates (**`EXECUTIVE`**, **`PREMIUM_TRAVEL`**, **`VIBRANT_JOURNEY`**), click **Generate Proposal** (`SKY-PRP-...-V1`), and export the **Proposal PDF** clearly marked `Not Paid`.
  - Next, edit the Event (`Edit Event` -> change `Payment Status` to `Paid`), save (`apply_event_payment_update_in_tx`), show the Proposal auto-updating to `Confirmed / Paid` and Event promoting to `Confirmed`, then open the **Official Payment Receipt** (`BookingReceipt.jsx`) with QR hash (`SB|...`) and download the Receipt PDF! Also visit **My Bookings** (`/my-bookings`) to show persisted bookings + audit history.

---

## Part 6 – Smart India Explorer (`/india-explorer` & `/india-explorer/:citySlug`)
- **What to Click:** **Travel Operations -> Smart India Explorer** (`/india-explorer`).
- **What to Do & Say:**
  - Show the interactive India map with all **6 supported domestic airport hubs** (`DEL`, `BOM`, `BLR`, `CCU`, `HYD`, `MAA`).
  - Click **Hyderabad** (or **Delhi**) -> **Explore City Attractions** (`/india-explorer/hyderabad`).
  - Toggle the **6 Category Filters** (`Historical & Heritage`, `Temples & Devotional`, `Museums & Cultural`, `Lakes, Parks & Nature`, `Family Entertainment`, `Popular Tourist Destinations`).
  - Click an attraction card -> point out **Wikimedia Commons photography with photographer credit & CC license links**, verified Google Places hours, and distance from airport.
  - Add 3–4 attractions -> open **Route Optimizer** -> click **Optimize Route** -> observe real road polylines (`Google Routes API v2` / `OSRM`), nearest-neighbor + 2-opt ordering (`Airport -> Stops -> Airport`), and verified opening-hour schedule fit badges.

---

## Part 7 – Multi-City Journey Planner (`/india-explorer/journey-planner`)
- **What to Click:** **Travel Operations -> Multi-City Journey** (`/india-explorer/journey-planner`).
- **What to Do & Say:**
  - Load preset or build a custom trip (`Hyderabad -> Delhi -> Mumbai`, `2` travellers, stays across dates). Point out strict `1–49` day CatBoost validation and same-day layover warnings.
  - Click **Estimate Multi-City Airfare** -> watch CatBoost price each leg cleanly without writing test junk to operational DB tables.
  - Inspect the **Multi-City Map**: highlight **violet dashed flight arcs** between airports cleanly separated from **blue/teal street-level sightseeing road polylines** (`Inspect Local Streets` city zoom chips).
  - Select attractions in **City Sightseeing Planner** for Delhi and Mumbai and click **Optimize City Route**.
  - Scroll briefly past **Local Transport Estimator** (`Budget` Metro vs `Standard` App Cab vs `Premium` SUV, noting live road segments only), **Accommodation Estimator** (auto rooms & calendar nights), **Food Estimator** (`Meals/Day` scaling), and **Extras** (verified landmark tariffs vs `"Not Available"`, Shopping/Snacks misc items, and `10%` Contingency).

---

## Part 8 – Complete Budget Dashboard
- **What to Show (`JourneyBudgetDashboardSection`):**
  - Show the **Grand Total Estimate** (`Airfare + Accommodation + Food + Local Transport + Attraction Tickets + Misc + Contingency`) and **Cost Per Traveller**.
  - Enter a **Maximum Available Budget** (e.g., `₹75,000`) -> point out live utilization bar and status tier (`Comfortable`, `Within Budget`, `Near Limit`, `Over Budget`).
  - Show the **Category Share Chart** (`100.0%` exact Hamilton allocation), **City Comparison Matrix**, **Smart Alerts & Optimization Insights**, and the **3 Travel Scenarios (`Budget` / `Standard` / `Premium`)** keeping Airfare constant.

---

## Part 9 – Intelligent Day-Wise Itinerary & Complete PDF
- **What to Show (`JourneyTimelineSection`):**
  - Walk through Day 1, Day 2, Day 3 cards showing flights (`Assumed planning slot`), breakfast/lunch meal breaks, road sightseeing legs with drive time + verified opening hours fit, overnight hotel rest (`Not a live hotel booking`), and **Per-Day Estimated Expenditure**.
  - Demonstrate live interactive controls: change **Start Time** (`08:00 AM`) or **Pace** (`Compact` / `Relaxed`), click **Recalculate**, use **Auto-Spread (`Nd`)** or **Stay Day `< / >`** on multi-day stops, or click **Show on Map** to zoom straight onto that city's streets!
  - Finish by clicking **Download Complete Journey PDF** on the dashboard (`journeyBudgetReportPdf.js`) -> open the multi-page A4 vector PDF highlighting all 8 sections including **Section 8: Day-by-Day Intelligent Itinerary Summary** and the Planning Disclaimer Box.

---

## Part 10 – Closing Summary for Judges
- Reiterate core strengths: End-to-end engineering (React 19 + FastAPI + TiDB Serverless TLS + CatBoost ML + Google Maps/Places/Routes + OSRM + Wikimedia + pure-JS Vector PDFs) paired with strict **financial honesty** (server price integrity checks, gated receipts, zero fake fallback fares, and explicit separation between operational bookings and planning estimators).
