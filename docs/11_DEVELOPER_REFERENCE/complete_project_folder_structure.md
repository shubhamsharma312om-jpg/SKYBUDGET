# Complete Project Folder & File Reference

An architectural encyclopedia mapping every important directory and file inside `SKYBUDGET/`, explaining **what it does**, **why it exists**, **what it depends on**, and **which external API / DB tier it touches**.

---

## 1. Root & Runtime Tooling (`SKYBUDGET/`)

| File / Directory | Purpose & Role | Dependencies / Consumers |
|---|---|---|
| `package.json` | Defines React 19, Vite 8, Tailwind 4, Express, Recharts, Google Maps, Lucide, SheetJS deps and build/start scripts | Node / Vite / esbuild |
| `server.ts` / `server.js` | Express runtime (`:3000`): serves Vite dev middleware or `dist/`, supervises local Uvicorn `:8001`, proxies `/api/*` (`52s`) | `backend/app/main.py`, `dist/index.html` |
| `scripts/ensure-backend.mjs` | Auto-creates `backend/.venv` and installs `requirements.txt` into `backend/.pydeps` before builds | `backend/requirements.txt` |
| `vite.config.ts` | Vite SPA build config (`@tailwindcss/vite`, `@vitejs/plugin-react`, `copy-unbundled-src-assets`) | `src/main.jsx`, `public/assets/*` |
| `.env.example`, `.env.local` (Git-ignored) | Environment configuration templates & browser Google Maps key slots | Loaded by `dotenv` & Vite |
| `public/assets/` | Aviation hero media, city webp fallbacks (`delhi`, `mumbai`, `bangalore`, `kolkata`, `hyderabad`, `chennai`), animated assets | Referenced by `mediaAssets.js`, `indiaAirportsData.js` |

---

## 2. Backend Architecture (`SKYBUDGET/backend/app/`)

| Path | Responsibility | Consumed By / DB / API |
|---|---|---|
| `main.py` | FastAPI v2.2 app init, `CORSMiddleware`, global `HTTPException` & `422` handlers, registers 11 routers, `/`, `/health`, `/api/health`, `/api/dashboard/summary` | Express proxy & all API clients |
| `core/config.py` | Parses `TiDBSettings`, `PaymentGatewaySettings`, `get_catboost_base_url()`, `get_allowed_origins()`, timeouts (`45s`), CA bundle resolution | `session.py`, `catboost_service.py`, `booking_service.py` |
| `db/base.py` & `db/session.py` | SQLAlchemy `DeclarativeBase`, singleton TLS engine (`pool_size=10`), `get_db()`, `check_database_health()` (`SELECT 1`) | All SQL services & routers |
| `models/travel.py` & `models/booking.py` | 10 ORM models: `Passenger`, `Event`, `EventPassenger`, `Budget`, `Expense`, `Notification`, `AppSetting`, `EventProposal`, `FlightBooking`, `BookingPayment` | `alembic/versions/0001–0003`, all services |
| `schemas/fare.py` | `CatBoostFlightInput` strict 10-feature Pydantic schema (`alias="class"`, `extra="forbid"`) | `api/fare.py`, `catboost_service.py` |
| `schemas/travel.py` & `booking.py` | Validated request/response schemas for Passengers, Events, Budgets, Expenses, Proposals, Bookings (`BookingCreate`), and Razorpay Payments | `api/*.py` |
| `api/fare.py` | `/api/fare/health`, `/model-info`, `/predict`, `/history` | `catboost_service.py` -> Render CatBoost API |
| `api/database.py` | `/api/database/health` | `session.py` -> TiDB Cloud |
| `api/passengers.py`, `events.py`, `budgets.py`, `expenses.py` | Operational CRUD endpoints + manifest assignments + quotations | `services/travel_service.py` -> TiDB |
| `api/proposals.py` | `/api/events/{id}/proposals`, `/receipt`, and atomic `/api/bookings/unpaid-with-event` | `services/proposal_service.py` |
| `api/bookings.py` | `/payment-config`, paginated CRUD, `/payments/initiate`, `/payments/verify` | `services/booking_service.py` -> TiDB + Razorpay |
| `api/analytics.py` | `/api/analytics/summary`, `/api/reports/summary` | `travel_service.py` + `catboost_service.py` |
| `api/notifications.py`, `settings.py` | Rule-synced inbox & validated preferences persistence | `settings_notifications_service.py` |

---

## 3. Shared Frontend Core, Design System & Services (`SKYBUDGET/src/`)

| Path | Responsibility | Dependencies / Consumers |
|---|---|---|
| `src/core/App.jsx`, `AppRouter.jsx`, `MainLayout.jsx`, `Sidebar.jsx`, `TopNav.jsx`, `navigation.js` | Application shell, 22 route mappings, section breadcrumbs & sidebar navigation | All top-level page modules |
| `src/design-system/*` | Tokens (`tokens.js`, `theme.js`) + 15 reusable UI primitives (`Button`, `Card`, `Badge`, `MetricCard`, `DataTable`, `Modal`, etc.) | Every page & component under `src/modules/` |
| `src/services/apiClient.js` | Central `fetch` client (`48s` timeout, structured error parsing, Render host block) | All domain API service modules |
| `src/services/dataCacheService.js` | Stale-While-Revalidate cache map with TTLs (`30s–300s`), filter UI state persistence & cache key invalidation | `dashboardService`, `travelApiService`, `bookingsService`, `predictionService`, `notificationsService`, `settingsService` |
| `src/services/dashboardService.js`, `travelApiService.js`, `predictionService.js`, `bookingsService.js`, `proposalsService.js`, `notificationsService.js`, `settingsService.js` | Domain HTTP service wrappers managing cache keys, concurrency queue (`MAX_CONCURRENT_PREDICTIONS=2`), and event emissions | Operational & Airfare pages |
| `src/shared/constants/airports.js`, `mediaAssets.js`, `apiContracts.js`, `hooks/useAutoCatBoostPrediction.js`, `utilities/formatters.js` | 6 metro constants, media paths, documented CatBoost contract, auto-predict hook, `formatINR` & `formatDate` | Shared across all 7 domain modules |

---

## 4. Feature Modules (`SKYBUDGET/src/modules/`)

| Module Folder | Files & Purpose |
|---|---|
| **`shubham/`** | `dashboard/` (Dashboard UI + 10 sections), `fare-estimator/` (Estimator page, `fareEstimatorDefaults.js` 10-feature builders, `fareIntelligenceEngine.js`, `farePredictionReportPdf.js`), `price-calendar/`, `booking/` (`BookingFlowPage`, `MyBookingsPage`, `CabinSeatMap`, `BookingQrCode`, `BookingReceipt`, `receiptExport.js`), `notifications/`, `settings/`, `system-analysis/`. |
| **`pranay/`** | `events/` (`EventsPage`, CRUD & calendar views, `EventDetailsModal`), `event-workspace/`, `event-planning/` (5-step `EventPlanningPage`, `budgetPlannerUtils.js`, `fareSummaryUtils.js`, `predictionContext.js`, `quotationExportUtils.js`). |
| **`sai/`** | `travellers/` (`TravellersPage`, `PassengerFormModal`, duplicate guards), `traveller-manifest/`, `travel-assignments/`. |
| **`vishwa/`** | `financial-management/` (Unified Budgets + Analytics), `budget-management/` (`budgetUtils.js` thresholds), `expenditure-analysis/` (`expenseUtils.js`), `analytics/` (`financialAnalyticsUtils.js`), `reports/` (`reportUtils.js`, `reportExports.js` PDF/XLSX/CSV). |
| **`proposals/`** | `CustomerProposalWorkspace.jsx`, `CustomerProposalModal.jsx`, `CustomerProposalPreview.jsx`, `proposalTemplates.js` (3 palettes), `proposalPdfGenerator.js`. |
| **`india-explorer/`** | `SmartIndiaExplorerPage.jsx`, `CityExplorationPage.jsx`, `indiaAirportsData.js`, `data/attractionCategories.js`, `curatedFallbackAttractions.js`, `services/mapsKeyConfig.js` (primary/backup slot config), `placesService.js` (Places v1 + 15m circuit breaker), `wikimediaService.js` (scored photo fetcher), `routingService.js` (Google Routes v2 + OSRM fallback + 2-opt optimizer). |
| **`journey-planner/`** | `MultiCityJourneyPlannerPage.jsx` + 12 section components (`JourneyBuilderCard`, `MultiCityJourneyMap`, `FlightEstimatesSection`, `CitySightseeingPlannerSection`, `TransportBudgetSection`, `JourneyTimelineSection`, `AccommodationBudgetSection`, `FoodBudgetSection`, `CityBudgetBreakdownSection`, `ExtrasBudgetSection`, `JourneyBudgetDashboardSection`, `JourneySummarySection`) + `data/` assumptions + 8 services (`journeyValidation`, `journeyPlannerService`, `budgetEstimatorService`, `transportEstimatorService`, `extrasEstimatorService`, `journeyDashboardService`, `itineraryBuilderService`, `journeyBudgetReportPdf`). |
