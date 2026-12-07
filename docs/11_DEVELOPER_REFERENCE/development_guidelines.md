# SKYBUDGET Development & Engineering Guidelines

Verified conventions actively enforced across the SKYBUDGET codebase:

1. **JavaScript / JSX Only Inside `src/`:**  
   All React components, hooks, constants, and client services under `src/` must use `.js` or `.jsx` (zero `.ts`/`.tsx` files inside `src/`). Only root runtime configuration (`server.ts`, `vite.config.ts`) uses TypeScript.
2. **Design System & Shell Compliance:**  
   All pages render inside `MainLayout`'s `<Outlet />` and consume `@/design-system` primitives (`Button`, `Card`, `Badge`, `MetricCard`, `DataTable`, `Modal`, `Notification`, `Skeleton*`, `ErrorState`, `EmptyState`). Never build isolated custom sidebars or top bars per module.
3. **Domestic Aviation & INR Guardrails:**  
   Core prediction schemas strictly support the 6 domestic Indian hubs (`DEL`, `BOM`, `BLR`, `CCU`, `HYD`, `MAA`), 6 carriers (`Air_India`, `Vistara`, `Indigo`, `SpiceJet`, `AirAsia`, `GO_FIRST`), 2 cabin classes (`Economy`, `Business`), and currency `INR` (`₹`).
4. **Module Isolation & Workflow Separation:**
   - Operational pages are imported strictly via `src/modules/<owner>/index.js`.
   - `india-explorer` and `journey-planner` remain cleanly decoupled from operational `events`, `budgets`, `expenses`, `flight_bookings`, and `event_proposals` TiDB tables so exploratory travel planning never creates orphan DB rows.
5. **Financial Integrity & Data Honesty:**
   - Never treat unavailable API estimates (airfare, live road routes, entry ticket fees) as `₹0` in display labels—mark them explicitly as `Unavailable` or `Not Available` and flag totals as `Partial` when excluded.
   - Never fabricate fake transaction IDs when payment gateway credentials are omitted; clearly distinguish Demo Mode from Razorpay Verified Paid.
   - Preserve PostgreSQL/SQL `SET NULL` audit trails on `budgets`, `expenses`, and `flight_bookings` so deleting parent entities does not erase financial records.
6. **External API & Secret Discipline:**
   - Server secrets (`TIDB_PASSWORD`, `DATABASE_URL`, `RAZORPAY_KEY_SECRET`, `CATBOOST_API_URL`) stay strictly in backend env vars (never `VITE_*`).
   - Browser Google Maps keys support primary/backup slots explicitly without automatic quota-evasion rotation, scrub `AIza...` tokens before UI error rendering, and enforce the 15-minute `RESOURCE_EXHAUSTED` circuit breaker.
