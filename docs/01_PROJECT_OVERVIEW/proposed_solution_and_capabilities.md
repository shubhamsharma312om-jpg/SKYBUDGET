# Proposed Solution & System Capabilities

## How SKYBUDGET Solves the Event-Travel Management Challenge

SKYBUDGET replaces disconnected spreadsheets and ad-hoc price guesses with a single unified platform divided into **six operational and analytical pillars**:

### Pillar 1: Predictive Airfare Intelligence (Shubham Module & FastAPI Proxy)
- **AI Fare Estimator (`/fare-estimator`):** Accepts origin, destination, booking date, departure date, and advanced carrier preferences (`airline`, `flight`, `departure_time`, `arrival_time`, `stops`, `class`, `duration`), calculates `days_left` (`1–49`), and queries the FastAPI proxy (`POST /api/fare/predict`) to obtain a CatBoost prediction in INR.
- **Comparative Intelligence (`fareIntelligenceEngine.js`):** Fans out deduplicated CatBoost queries across all 6 airlines, ±3 alternative departure dates, and alternative metro corridors while capping concurrency at `2` simultaneous requests (`MAX_CONCURRENT_PREDICTIONS = 2`) to protect the Render ML worker.
- **Fare Calendar (`/price-calendar`):** Visualizes day-by-day predicted fare fluctuations and saved prediction history.

### Pillar 2: Unified Event, Traveller & Manifest Coordination (Pranay & Sai Modules)
- **Passenger Directory (`/travellers`):** Stores traveller demographics, contact info, and preferred carrier/class, generating deterministic codes (`P0001`, `P0002`, ...) and guarding against duplicate emails or phones (`_check_passenger_duplicates`).
- **Event Directory (`/events`) & Workspace (`/events/workspace`):** Tracks `INDIVIDUAL` and `GROUP` events with canonical statuses (`Planned`, `Confirmed`, `Ongoing`, `Completed`, `Cancelled`), airline routing, and financial rollups.
- **5-Step Event Planner (`/events/planning`):** Guides the event manager through `Event Details -> Passengers -> Fare Summary -> Budget Overview -> Payment & Receipt`, atomically persisting the Event, newly added/linked Passengers, `EventPassenger` mappings, Event `Budget`, and planner snapshot metadata inside `AppSetting` (`event_plan_meta_<event_id>`).

### Pillar 3: Customer Proposals, Server-Verified Bookings & Receipts (`proposals` & `booking` Modules)
- **Versioned Client Proposals (`CustomerProposalWorkspace.jsx`):** Freezes an immutable quotation snapshot (`EventProposal.snapshot_json`) with auto-incrementing version refs (`SKY-PRP-YYYYMMDD-EVTxxxx-V1`) across three distinct visual PDF templates (`EXECUTIVE`, `PREMIUM_TRAVEL`, `VIBRANT_JOURNEY`).
- **Booking Flow (`/booking` & `/my-bookings`):** Supports single or multi-passenger bookings up to 500 tickets (`MAX_BOOKING_TICKETS`), interactive 3-3 cabin seat preference selection (`CabinSeatMap.jsx`), CatBoost price integrity enforcement (`verify_prediction_integrity`), idempotent atomic creation of unpaid Event + Booking (`POST /api/bookings/unpaid-with-event`), Razorpay HMAC-SHA256 payment verification (`POST /api/bookings/{id}/payments/verify`), and QR-verified receipts (`SKY-RCP-xxxxx`).

### Pillar 4: Financial Control, Notifications & Executive Reporting (Vishwa & Shubham Modules)
- **Financial Management (`/financial-management`, `/budget`, `/analytics`):** Combines Budget allocation (`EVENT` or `INDIVIDUAL`), Expense attribution (`ExpenditureAnalysisPage.jsx`), Recharts utilization charts, and filterable cross-entity cohorts in one unified workspace.
- **Automated Rule Notifications (`settings_notifications_service.py`):** Evaluates database state on a 20-second cooldown (`_NOTIFICATION_SYNC_COOLDOWN_SECONDS`) to raise deduplicated alerts (`notifications.dedupe_key`) for events within 14 days, imminent departures within 3 days, warning budgets (`75–89.9%`), critical budgets (`90–100%`), and overspent budgets (`>100%`).
- **Structured Reporting (`/reports`):** Generates multi-category tabular and vector reports exportable directly in `.pdf`, `.xlsx` (SheetJS), and `.csv`.

### Pillar 5: Smart India Explorer & Route Optimizer (`src/modules/india-explorer/`)
- **Interactive India Hub Map (`/india-explorer`):** Displays all 6 SKYBUDGET domestic airport hubs using `@vis.gl/react-google-maps` with custom SVG markers and hub cards.
- **City Attraction Discovery (`/india-explorer/:citySlug`):** Discovers curated/live attractions across 6 categories (`Historical & Heritage`, `Temples & Devotional`, `Museums & Cultural`, `Lakes, Parks & Nature`, `Family Entertainment`, `Popular Tourist Destinations`) via **Google Places API (New)** (`places:searchText` & `places:searchNearby`), enriched asynchronously with verified photographs and CC licenses from **Wikimedia Commons**, protected by a `RESOURCE_EXHAUSTED` quota circuit breaker and 6-city offline curated fallback dataset.
- **Intelligent Sightseeing Route Optimizer (`routingService.js`):** Fetches an N×N OSRM distance matrix, sequences stops via nearest-neighbor + opening-hour penalty + 2-opt loop refinement (`Airport -> Stops -> Airport`), and fetches turn-by-turn road polylines from **Google Routes API v2** (falling back to **OSRM** or unplotted Haversine estimates).

### Pillar 6: Multi-City Journey Planner & Complete Budget Dashboard (`src/modules/journey-planner/`)
- **Continuous Multi-City Planner (`/india-explorer/journey-planner`):** Chains sequential Indian flights (`validateAndAnalyzeJourney`), predicts every valid leg via CatBoost, renders flight arcs vs. road polylines (`MultiCityJourneyMap.jsx`), and estimates **Accommodation**, **Food**, **Local Transportation**, **Attraction Tickets**, **Miscellaneous Expenses**, and **Contingency Buffer**.
- **Financial Dashboard & Day-Wise Itinerary (`JourneyBudgetDashboardSection.jsx` & `JourneyTimelineSection.jsx`):** Compares `Budget / Standard / Premium` scenarios without mutating active state, tracks utilization against a user budget target, generates an interactive chronological day-wise itinerary (`buildIntelligentDayWiseItinerary`), and downloads a multi-page vector PDF (`journeyBudgetReportPdf.js`).
