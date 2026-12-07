# Frontend & Backend Architecture

## 1. Frontend Architecture (`SKYBUDGET/src/`)

**Simple Explanation:**  
The frontend is organized into three layers: a shared application frame (sidebar, top header, buttons, cards, and modals), a service layer that talks to the backend and caches results so screens feel instant, and feature modules for each workflow.

**Technical Details:**
- **Pure JavaScript/JSX Constraint:** Every file under `src/` uses `.js` or `.jsx` (zero `.ts` or `.tsx` files inside `src/`). `server.ts` and `vite.config.ts` remain TypeScript at the project root for Express/Vite tooling, validated via `npx tsc --noEmit`.
- **Unified Shell (`src/core/MainLayout.jsx`):** Renders a responsive dark-navy fixed `Sidebar.jsx` (`NAVIGATION_SECTIONS` in `src/core/navigation.js`), sticky `TopNav.jsx` with dynamic breadcrumbs from `ROUTE_METADATA`, and an `<Outlet />` inside `<main>` via `react-router-dom` v7.
- **Design System (`src/design-system/`):** Centralized tokens (`tokens.js`, `theme.js`) and reusable UI primitives (`Button`, `Card`, `Badge`, `MetricCard`, `Input`, `Select`, `Textarea`, `DataTable`, `Modal`, `Notification`, `EmptyState`, `ErrorState`, `SkeletonCard`, `SkeletonTable`, `Tooltip`) re-exported through `src/design-system/index.js`.
- **Feature Modules (`src/modules/`):**
  - `shubham/` — Dashboard, AI Fare Estimator, Price Calendar, Notifications, Settings, System Analysis, Booking Flow, My Bookings.
  - `pranay/` — Events Directory, Event Workspace, 5-Step Event Planner.
  - `sai/` — Travellers Directory, Traveller Manifest, Travel Assignments.
  - `vishwa/` — Unified Financial Management (Budgets + Analytics), Expenditure Analysis, Multi-format Reports.
  - `proposals/` — Customer Proposal Workspace, 3 Stationery Templates & Proposal PDF Generator.
  - `india-explorer/` — Smart India Explorer Hub Map, 6-City Attraction Discovery, Wikimedia Enrichment & Route Optimizer.
  - `journey-planner/` — Multi-City Journey Builder, Hospitality/Transport/Extras Estimators, Complete Budget Dashboard, Day-Wise Itinerary & Vector PDF Generator.
- **Client Services & Shared Layer (`src/services/`, `src/shared/`):**
  - `apiClient.js`: HTTP `fetch` wrapper (`48s` timeout, structured error unwrapping).
  - `dataCacheService.js`: Stale-While-Revalidate (SWR) in-memory map cache + UI filter state persistence.
  - Domain clients: `dashboardService.js`, `predictionService.js`, `travelApiService.js`, `bookingsService.js`, `proposalsService.js`, `notificationsService.js`, `settingsService.js`, `eventService.js`, `travellerService.js`, `storageService.js`.
  - Shared constants & hooks: `airports.js`, `mediaAssets.js`, `apiContracts.js`, `useAutoCatBoostPrediction.js`, `formatters.js`.

---

## 2. Backend Architecture (`SKYBUDGET/backend/app/`)

**Simple Explanation:**  
The Python backend follows a strict four-layer pattern so HTTP handling, data validation, business math, and SQL tables never tangle into spaghetti code.

**Technical Layer Separation:**

| Layer | Directory | Purpose & Examples |
|---|---|---|
| **1. Application Core & Entry** | `backend/app/main.py`, `backend/app/core/config.py` | Initializes `FastAPI` v2.2.0, configures `CORSMiddleware`, registers 11 routers, handles global `HTTPException` & `RequestValidationError` (422), parses env config (`TiDBSettings`, `PaymentGatewaySettings`, `get_catboost_base_url()`). |
| **2. Database Session & Migrations** | `backend/app/db/base.py`, `backend/app/db/session.py`, `backend/alembic/` | SQLAlchemy 2.0 `DeclarativeBase`, singleton `Engine` keyed by connection tuple, verified SSL `ssl.create_default_context()`, `pool_size=10`, `max_overflow=15`, `pool_recycle=280`, FastAPI `get_db()` generator dependency, Alembic versions `0001`–`0003`. |
| **3. ORM Models** | `backend/app/models/travel.py`, `backend/app/models/booking.py` | 10 mapped classes defining columns, types, FKs, unique keys, composite indexes, and SQLAlchemy relationships. |
| **4. Pydantic Schemas** | `backend/app/schemas/fare.py`, `travel.py`, `booking.py` | Validates incoming JSON before touching business logic or SQL (`CatBoostFlightInput`, `PassengerCreate`, `EventCreate`, `BudgetCreate`, `ExpenseCreate`, `EventProposalCreate`, `BookingCreate`, `PaymentInitiateRequest`, `PaymentVerifyRequest`). |
| **5. API Routers** | `backend/app/api/*.py` (11 files) | Thin HTTP adapters extracting query/path/body parameters, injecting `db: Session = Depends(get_db)`, delegating to services, and returning serialized JSON. |
| **6. Service Layer** | `backend/app/services/*.py` (5 files) | Implements transaction boundaries (`db.flush()` -> code generation -> `db.commit()` -> `db.rollback()`), server pricing calculations, idempotency guards, CatBoost HTTPX async proxy + price-tamper checks, Razorpay HMAC-SHA256 verification, and rule-based notification synchronization. |
