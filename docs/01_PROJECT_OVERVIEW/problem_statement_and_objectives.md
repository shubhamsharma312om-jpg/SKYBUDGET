# Problem Statement & Project Objectives

## 1. Real-World Problems Faced by Event Managers

Organizing corporate conferences, offsites, leadership summits, and multi-traveller group trips across India creates severe operational and financial friction when handled manually:

1. **Unpredictable Domestic Airfare Fluctuations:**  
   Ticket prices across metro corridors (such as `DEL -> BOM` or `BLR -> HYD`) vary sharply based on airline, departure window, stop count, cabin class, and booking lead time (`days_left`). Manually checking multiple airline portals for 10–50 delegates slows down initial budget quoting and leads to inaccurate customer proposals.
2. **Fragmented Spreadsheets & Data Silos:**  
   Event managers typically juggle separate spreadsheets for passenger rosters, flight preferences, approved client budgets, actual vendor invoices/expenses, and client quotation documents. Without relational links (`event_passengers`, `budgets.event_id`, `expenses.budget_id`), overspending is discovered only after the event finishes.
3. **Manual Proposal-to-Booking Confusion:**  
   Creating a customer quotation PDF by hand often causes pricing mismatches once tickets are confirmed, or accidentally marks unpaid customer proposals as confirmed bookings and generates duplicate event entries.
4. **Hidden Multi-City Ground & Hospitality Costs:**  
   Airfare alone represents only part of a group or family trip. Accommodation room counts, daily meal scaling, local road transport across attractions, monument entry tickets, and emergency contingency buffers are notoriously difficult to calculate consistently without fabricating flat guesses.
5. **Untimely Budget Overrun Visibility:**  
   Managers lack automated notifications when event expenses cross `75%` (warning), `90%` (critical), or `100%` (overspent), or when departure dates approach within 7 days.

---

## 2. Project Objectives

Based on the implemented modules across `backend/app/` and `src/modules/`, SKYBUDGET achieves the following concrete objectives:

1. **AI-Assisted Domestic Airfare Intelligence:**  
   Provide instant INR airfare predictions powered by the deployed **CatBoost Regressor** model via `/api/fare/predict`, augmented by airline comparison, alternative date (`±3` days) discovery, alternative route scanning, feature explainability, and saved historical tracking (`FareEstimatorPage.jsx`, `PriceCalendarPage.jsx`).
2. **Centralized Operational Entity Management (TiDB Cloud):**  
   Maintain single-source-of-truth records for Passengers (`passengers`), Events (`events`), Many-to-Many Manifests (`event_passengers`), Budgets (`budgets`), and Expenses (`expenses`) with server-computed utilization metrics and atomic transactions (`travel_service.py`).
3. **End-to-End Customer Proposal & Flight Booking Lifecycle:**  
   Support versioned client proposals (`event_proposals`) across 3 executive templates (`EXECUTIVE`, `PREMIUM_TRAVEL`, `VIBRANT_JOURNEY`), atomic unpaid booking creation (`POST /api/bookings/unpaid-with-event`), Razorpay/demo payment tracking (`flight_bookings`, `booking_payments`), cabin seat preference selection (`CabinSeatMap.jsx`), and QR-coded payment receipts strictly gated behind `Paid` status.
4. **Honest Financial Governance & Multi-Format Reporting:**  
   Enforce real database math (`Actual Spent <= Allocated Budget` checks, threshold alerts at `75%`, `90%`, `100%`) across `FinancialManagementPage.jsx`, `ExpenditureAnalysisPage.jsx`, `NotificationsPage.jsx`, and exportable **PDF**, **XLSX**, and **CSV** reports (`ReportsPage.jsx`).
5. **Interactive Destination Discovery & Multi-City Journey Planning:**  
   Deliver an interactive 6-city map (`SmartIndiaExplorerPage.jsx`), live Places discovery + Wikimedia Commons photo curation (`CityExplorationPage.jsx`), road-routed sightseeing optimization (`routingService.js`), and a full **Multi-City Journey Planner** (`/india-explorer/journey-planner`) featuring complete category budgets, intelligent day-wise scheduling (`itineraryBuilderService.js`), and vector PDF export (`journeyBudgetReportPdf.js`).
6. **Strict Financial Integrity (Zero Fake Numbers):**  
   Never fabricate airfare, hotel prices, taxi fares, opening hours, or entry ticket tariffs when upstream APIs or data are unavailable; mark missing figures explicitly as `Unavailable` or `Not Available` while keeping total calculations mathematically verifiable.
