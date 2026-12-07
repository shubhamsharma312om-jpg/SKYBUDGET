# Stakeholders, User Personas & Engineering Ownership

## 1. Platform Stakeholders (Business & End-User View)

Because SKYBUDGET bridges corporate travel logistics, budget control, and ML airfare intelligence, five primary stakeholder groups benefit from the system:

| Stakeholder | Primary Responsibilities & Goals | Primary SKYBUDGET Modules Used |
|---|---|---|
| **Corporate Event Manager** *(Primary User)* | Plans conferences, offsites, and client delegations; estimates travel budgets before approval; assigns delegates; monitors schedules and alerts. | Dashboard (`/`), Events (`/events`), 5-Step Event Planner (`/events/planning`), Notifications (`/notifications`), Settings (`/settings`) |
| **Travel Desk / Operations Coordinator** | Forecasts flight fares across carriers and dates; maintains passenger roster; handles seat preferences and flight bookings; generates itineraries. | AI Fare Estimator (`/fare-estimator`), Fare Calendar (`/price-calendar`), Travellers (`/travellers`), Flight Booking (`/booking`, `/my-bookings`), Multi-City Journey Planner (`/india-explorer/journey-planner`) |
| **Finance Controller / Auditor** | Allocates INR caps per event or passenger; audits itemized expenses; catches 75%/90%/100% overruns; exports compliance reports. | Financial Management (`/financial-management`), Expenditure Analysis (`/analytics/expenditure`), Reports (`/reports`) |
| **Corporate Client / Customer** *(Indirect Recipient)* | Reviews itemized travel quotations, compares package totals, confirms travel plans, and receives official QR-verified payment receipts. | Generated Customer Proposal PDFs (`EXECUTIVE`, `PREMIUM_TRAVEL`, `VIBRANT_JOURNEY`) & Booking Payment Receipts (`BookingReceipt.jsx`) |
| **Family / Multi-City Leisure & Group Planner** | Explores tourist attractions across major Indian cities, optimizes local road sightseeing loops, and budgets lodging, food, transit & entry tickets. | Smart India Explorer (`/india-explorer`), City Discovery (`/india-explorer/:citySlug`), Multi-City Journey Planner (`/india-explorer/journey-planner`) |

> **Important Security Context:** The current version of SKYBUDGET operates as a single-workspace enterprise planning tool **without user login, role-based access control (RBAC), or multi-tenant user accounts**. All routes in `AppRouter.jsx` are directly accessible within the workspace session.

---

## 2. How Event Managers Use SKYBUDGET End-to-End

A corporate event manager's typical operational cycle follows five stages:

1. **Intelligence & Pre-Quoting:** Check executive KPIs on `/` (`DashboardPage.jsx`), run CatBoost fare estimates on `/fare-estimator`, and compare airlines or ±3-day windows before committing to dates.
2. **Event Assembly:** Launch `/events/planning` (5-step wizard), define `GROUP` or `INDIVIDUAL` travel metadata, attach or create passengers in `passengers` + `event_passengers`, review CatBoost group fares with optional discounts, set INR category budget allocations, and save atomically (`POST /api/events`).
3. **Client Proposal & Negotiation:** Open the Event Details or Proposal modal to generate a versioned **Customer Proposal** PDF (`CustomerProposalWorkspace.jsx`), keeping status `Not Paid` (`Awaiting Customer Confirmation`) without creating fake receipts or duplicate events.
4. **Booking Confirmation & Payment:** Once approved, record payment verification (manual settlement status update on an event/booking, or Razorpay Checkout HMAC signature verification when configured) to move status to `Confirmed` / `Paid` (`Verified Paid`) and unlock the official QR-coded receipt.
5. **Post-Event Financial Audit:** Record ground expenses in `/analytics/expenditure`, respond to automated threshold alerts in `/notifications`, inspect budget-vs-actual charts in `/financial-management`, and export PDF/XLSX/CSV audit packs from `/reports`.

---

## 3. Modular Development Ownership (Engineering View)

Originally architected by a four-member team (`docs/TEAM_RESPONSIBILITIES.md`), the React frontend preserves clean domain folders inside `src/modules/` integrated through barrel `index.js` files:

| Folder | Module Scope |
|---|---|
| `src/core/`, `src/design-system/`, `src/services/`, `src/shared/` | Shared shell (`MainLayout`, `Sidebar`, `TopNav`, `AppRouter`), tokens/components, HTTP & SWR cache layer, constants & contracts |
| `src/modules/shubham/` | Executive Dashboard, AI Fare Estimator + Intelligence Engine, Fare Calendar, Notifications, Settings, System Analysis, Booking Flow & My Bookings |
| `src/modules/pranay/` | Events Directory, Event Workspace, 5-Step Event Planning Wizard, Preliminary Review & Quotation Modals |
| `src/modules/sai/` | Travellers Directory, Traveller Manifest, Travel Assignments |
| `src/modules/vishwa/` | Unified Financial Management (`BudgetPage` + `AnalyticsPage` integration), Expenditure Analysis, Multi-format Reports |
| `src/modules/proposals/` | Customer Proposal Workspace, 3 Stationery Templates (`EXECUTIVE`, `PREMIUM_TRAVEL`, `VIBRANT_JOURNEY`), Proposal PDF Generator |
| `src/modules/india-explorer/` | Smart India Explorer Interactive India Map, 6-City Attraction Discovery (`placesService.js`), Wikimedia Commons Enricher, Route Optimizer |
| `src/modules/journey-planner/` | Multi-City Journey Validator, Hospitality/Transport/Extras/Itinerary Estimators, Budget Dashboard, Complete Journey PDF Report |
