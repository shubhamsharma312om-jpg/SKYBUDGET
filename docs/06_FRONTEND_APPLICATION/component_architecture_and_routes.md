# Frontend Component Architecture & Route Map

All implemented URL routes in `SKYBUDGET/src/core/AppRouter.jsx` and navigation items in `src/core/navigation.js`:

## 1. Complete Implemented Route Table

| Route Path | Page Component | Nav Section | Domain Focus |
|---|---|---|---|
| `/` | `DashboardPage` | Overview | Executive KPIs, AI vs DB health, Upcoming Events, Travel Timeline, Activities |
| `/events` | `EventsPage` | Travel Operations | Corporate & individual event CRUD, status badges, payment & proposal actions, calendar toggle |
| `/events/workspace` | `EventWorkspacePage` | Travel Operations | Deep event coordination workspace |
| `/events/planning` | `EventPlanningPage` | Travel Operations | 5-step wizard: Event Details -> Passengers -> Fare Summary -> Budget Overview -> Payment & Receipt |
| `/travellers` | `TravellersPage` | Travel Operations | Passenger directory (`P0001`), duplicate guards, profile stats |
| `/travellers/manifest` | `TravellerManifestPage` | Travel Operations | Consolidated event-wise passenger rosters |
| `/travellers/assignments` | `TravelAssignmentsPage` | Travel Operations | Assign/unassign travellers to scheduled events |
| `/booking` | `BookingFlowPage` | Travel Operations | Single/group flight booking up to 500 tickets, 3-3 seat map, discounts, Razorpay/Demo checkout, Customer Proposal embed |
| `/my-bookings` | `MyBookingsPage` | Travel Operations | Paginated persisted bookings (`SKY-BK-xxxxx`), QR verification, payment initiation, PDF receipts |
| `/india-explorer` | `SmartIndiaExplorerPage` | Travel Operations | Interactive India map with 6 domestic airport hubs + hub explorer cards |
| `/india-explorer/:citySlug` | `CityExplorationPage` | Travel Operations | Live Google Places discovery across 6 categories, Wikimedia photos + Phase 4 Sightseeing Route Optimizer |
| `/india-explorer/journey-planner` | `MultiCityJourneyPlannerPage` | Travel Operations | Multi-City Journey Builder, CatBoost flight legs, Hospitality/Transport/Extras budgets, Dashboard, Day-Wise Itinerary & Vector PDF |
| `/fare-estimator` | `FareEstimatorPage` | Fare Intelligence | 10-feature CatBoost fare inference + Airline Comparison, Historical Intelligence, Outlook, Alt Dates/Routes, Explainability |
| `/price-calendar` | `PriceCalendarPage` | Fare Intelligence | Multi-day predicted fare calendar comparison & saved predictions |
| `/financial-management` | `FinancialManagementPage` | Financial Management | Unified Budgets + Analytics + Trends + Event/Passenger Cohorts (aliases `/budget` and `/analytics` also render this unified workspace) |
| `/budget` | `FinancialManagementPage` | *(Alias)* | Direct route compatibility alias |
| `/analytics` | `FinancialManagementPage` | *(Alias)* | Direct route compatibility alias |
| `/analytics/expenditure` | `ExpenditureAnalysisPage` | Financial Management | Detailed expense ledger CRUD, budget impact banners & category analytics |
| `/reports` | `ReportsPage` | Reporting | Multi-category structured audit report preview & PDF/XLSX/CSV export |
| `/notifications` | `NotificationsPage` | System | Filtered rule-driven operational alerts (mark read, mark all read, delete) |
| `/settings` | `SettingsPage` | System | General defaults, travel defaults, notification toggles, DB/FastAPI/CatBoost live diagnostics |
| `/analysis` | `SettingsPage` | *(Alias)* | Direct compatibility route (`SystemAnalysisPage.jsx` also exists as standalone ML diagnostic component) |

---

## 2. Module Barrel Pattern (`index.js`)

To prevent tight coupling, `AppRouter.jsx` imports pages exclusively through module barrels (`src/modules/shubham/index.js`, `src/modules/pranay/index.js`, `src/modules/sai/index.js`, `src/modules/vishwa/index.js`) and top-level pages of `india-explorer/` and `journey-planner/`.
