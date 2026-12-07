# Features: Executive Dashboard, Financial Management Analytics & Reports

Covers `/`, `/financial-management` (`/budget`, `/analytics`), `/analytics/expenditure`, and `/reports`.

---

## Feature 1: Executive Dashboard (`/`)

### A. Feature Introduction
The Executive Dashboard is SKYBUDGET's primary landing page (`DashboardPage.jsx`), summarizing live database connectivity, CatBoost ML availability, corporate event volume, traveller counts, INR financial totals, upcoming departures timeline, and system activities.

### B. Why It Is Needed
Event managers need an instant health & exposure overview ("How much money is allocated vs spent?", "Is the AI model warm?", "Which trips leave soon?") before drilling into sub-screens.

### C. Intended User
Corporate Event Managers and Travel Coordinators.

### D. Step-by-Step User Workflow
1. Open `/` (`Dashboard`).
2. Inspect hero metrics, TiDB / CatBoost connection status pills, and Financial Overview strip.
3. Change the global date filter (`All Dates`, `Next 7 Days`, `Next 30 Days`, `Next 90 Days`, `Last 30 Days`).
4. Click Quick Action buttons (`New Event`, `Predict Airfare`, `Add Traveller`, `Manage Budgets`, `Explore India`) or Refresh.

### E. User Inputs
`dateRange` filter selector (`all`, `next_7`, `next_30`, `next_90`, `last_30`) persisted via `setUiState('dashboard')`.

### F. Validation
Dates parsed safely (`isWithinDateRange`); null/invalid dates excluded cleanly from bounded windows without runtime exceptions.

### G. Frontend Implementation
- Page: `src/modules/shubham/dashboard/DashboardPage.jsx`
- Service: `src/services/dashboardService.js` (`fetchDashboardData`, `buildDashboardViewModel`, `DATE_RANGE_OPTIONS`)
- Components: `DashboardHeroSection`, `DashboardHeader`, `MetricCardsSection`, `FinancialOverviewSection`, `FareIntelligenceSection`, `UpcomingEventsSection`, `TravelTimelineSection`, `RecentActivitiesSection`, `QuickActionsSection`, `DashboardAlertsSection`.

### H. Backend Implementation
`GET /api/dashboard/summary` in `backend/app/main.py` calling `travel_service.get_dashboard_summary_records(db)` + `catboost_service.get_prediction_history()`.

### I. Database Interaction
Reads `events`, `passengers`, `event_passengers`, `budgets`, `expenses`, and `app_settings`. No writes performed.

### J. Business Logic & Calculations
`buildDashboardViewModel()` filters entities by `dateRange`, computes `totalAllocated`, `totalSpent`, `remainingBalance`, `utilizationPct`, identifies Upcoming Events (`Planned`/`Confirmed`/`Ongoing`), builds travel timeline chronologically, and surfaces high-utilization / missing-DB alerts.

### K. Output
7+ responsive KPI cards, financial utilization progress bars, AI average predicted fare card, upcoming event cards, merged activity stream (`[:12]`), and direct navigation shortcuts.

### L. Error Handling
If TiDB is disconnected (`databaseConnected: false`), returns empty SQL arrays + CatBoost predictions with an honest configuration notice banner; on FastAPI network failure (`HTTP 503`/`0`), renders `ErrorState` with `"Retry Dashboard"`.

### M. Dependencies
`apiClient.js`, `dataCacheService.js`, `predictionService.js` (health check), `settingsService.js` (default range).

### N. Practical Example
If an organization has 2 budgets totaling `₹2,00,000` and 3 expenses totaling `₹1,62,000`, `Next 30 Days` filters matching upcoming events and shows `81.0%` budget utilization with `₹38,000` remaining plus recent CatBoost prediction activities.

---

## Feature 2: Unified Financial Management (`/financial-management`, `/budget`, `/analytics`) & Expenditure Analysis (`/analytics/expenditure`)

### A–C. Overview, Need & User
Unifies INR budget caps, real-time spending analytics, monthly trend charts, and expense ledger CRUD into one workspace (`FinancialManagementPage.jsx`, `ExpenditureAnalysisPage.jsx`) for Finance Controllers and Event Managers.

### D–F. Workflow, Inputs & Validation
1. View top KPIs (`Total Allocated`, `Total Spent`, `Remaining Balance`, `Utilization %`, `Overspent Count`).
2. Create/Edit Budget (`BudgetFormModal`): choose `EVENT` (select event) or `INDIVIDUAL` (select passenger), enter `budget_name` (>=2 chars) and `allocated_amount` (`> 0`, INR only).
3. Switch to `/analytics/expenditure` or open **Log Expense** (`ExpenseFormModal`): select `category` (`Flight Tickets`, `Accommodation`, `Food`, `Local Transport`, `Visa and Documentation`, `Travel Insurance`, `Other`), link optional Budget/Event/Passenger, enter description (`2–500` chars), positive `amount`, and `expense_date` (`1900–2100`).
4. Filter Analytics by `dateFrom`, `dateTo`, `month`, `year`, `budgetType`, `status` (`On Track <75%`, `Warning 75–89.9%`, `Critical 90–100%`, `Overspent >100%`).

### G–I. Frontend, Backend & DB
- **Frontend:** `src/modules/vishwa/financial-management/FinancialManagementPage.jsx`, `vishwa/budget-management/*`, `vishwa/expenditure-analysis/*`, `vishwa/analytics/*`.
- **Backend:** `budgets.py`, `expenses.py`, `analytics.py` -> `travel_service.py` (`list_budgets`, `create_budget`, `list_expenses`, `create_expense`, `_validate_foreign_refs`).
- **Tables:** `budgets`, `expenses` (joined with `events` & `passengers`; sets `SET NULL` on delete).

### J–N. Calculations, Output, Errors & Example
- `utilizationPct = round((actualExpenses / allocated) * 1000) / 10`.
- Alert classification: `>= 100%` Overspent (crimson), `90–99.9%` Critical (rose), `75–89.9%` Warning (amber), `< 75%` On Track (emerald).
- Interactive Recharts (`BudgetUtilizationCharts`, `MonthlyTrendsSection`, `ExpenseAnalyticsSection`) + CSV/PDF snapshot exports (`downloadFinancialSummaryPdf`, `downloadEventFinancialsCsv`).
- Invalid inputs trigger inline validation errors (`422`); creating/updating expenses automatically invalidates `budgets:`, `dashboard:`, and `notifications:` caches.

---

## Feature 3: Audit Reports (`/reports`)

### A–C. Overview, Need & User
Interactive executive & cohort reporting center (`ReportsPage.jsx`) for generating downloadable audit documents across Executive Summary, Events, Passengers, Budgets, Expenses, Financial Variance, and Airfare Predictions.

### D–N. Workflow, Implementation, Exports & Integrity
- **Inputs:** Category tile (`REPORT_CATEGORIES`), specific report template, global cohort filters (`dateFrom/To`, `eventId`, `passengerId`, `category`, `airline`, `travelClass`), and Export Format (`PDF`, `XLSX`, `CSV`).
- **Frontend Files:** `src/modules/vishwa/reports/ReportsPage.jsx`, `reportUtils.js` (aggregation & filtering), `reportExports.js` (generates CSV UTF-8 BOM, multi-sheet SheetJS `.xlsx`, and vector `.pdf`).
- **Backend:** `GET /api/reports/summary` (`analytics.py`) + `/api/events`, `/api/passengers`, `/api/budgets`, `/api/expenses`, `/api/fare/history`.
- **Strict Honesty:** Unpopulated categories display clean availability states rather than dummy metrics; AI prediction rows stamp `AI Predicted Fare – Not a Live Ticket Price`.
