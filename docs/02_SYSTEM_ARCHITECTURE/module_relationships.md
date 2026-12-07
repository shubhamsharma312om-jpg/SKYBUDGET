# Module Relationships & Dependency Architecture

## Architectural Decoupling Across Modules

SKYBUDGET is structured so foundational infrastructure (`core`, `design-system`, `services`, `shared`) flows downward to domain modules without circular dependencies between peer features.

### Dependency Matrix

| Consumer Module | Shared Dependencies Used | Cross-Module / Backend Integration |
|---|---|---|
| `src/core/` | Imports public pages from `modules/shubham/index.js`, `pranay/index.js`, `sai/index.js`, `vishwa/index.js`, plus `india-explorer` & `journey-planner` pages | Never imports deep child components from operational team modules (follows `MODULE_INTEGRATION.md`). |
| `src/modules/shubham/` | `design-system`, `services/*` (`apiClient`, `dashboardService`, `predictionService`, `bookingsService`, `notificationsService`, `settingsService`), `shared/hooks/useAutoCatBoostPrediction` | `FareEstimatorPage` passes transient context into `pranay/event-planning/predictionContext.js` ("Plan This Trip") and `booking/bookingUtils.js` ("Book a Flight"). `BookingFlowPage` renders `proposals/CustomerProposalWorkspace.jsx`. |
| `src/modules/pranay/` | `design-system`, `services/travelApiService.js`, `services/bookingsService.js`, `services/settingsService.js`, `shared/constants/airports.js`, `useAutoCatBoostPrediction` | Reuses `shubham/fare-estimator/fareEstimatorDefaults.js` (10-feature CatBoost builders), `sai/travellers/components/PassengerFormModal.jsx` (inline traveller creation inside planner), and `proposals/CustomerProposalModal.jsx`. |
| `src/modules/sai/` | `design-system`, `services/travelApiService.js` (`/api/passengers`, `/api/events/{id}/passengers`) | Exposes `TravellersPage`, `TravellerManifestPage`, `TravelAssignmentsPage`, and reusable `PassengerFormModal`. |
| `src/modules/vishwa/` | `design-system`, `services/travelApiService.js`, `services/predictionService.js`, `recharts`, `xlsx` | Consumes shared DB entities (`budgets`, `expenses`, `events`, `passengers`) and `EventDetailsModal` (`pranay/`) + `fareEstimatorDefaults.js` (`shubham/`). |
| `src/modules/proposals/` | `design-system`, `services/proposalsService.js`, `shared/utilities/formatters.js` | Embedded inside `BookingFlowPage`, `EventDetailsModal`, and `EventPlanningPage`; generates vector PDFs (`proposalPdfGenerator.js`) and persists snapshots in `/api/events/{id}/proposals`. |
| `src/modules/india-explorer/` | `design-system`, `shared/constants/airports.js`, `@vis.gl/react-google-maps` | Self-contained 6-city attraction discovery, Wikimedia enrichment & sightseeing routing engine (`placesService`, `routingService`, `wikimediaService`, `mapsKeyConfig`). |
| `src/modules/journey-planner/` | `design-system`, `shared/utilities/formatters.js`, `services/predictionService.js` | Reuses `india-explorer` (`indiaAirportsData.js`, `routingService.js`, `placesService.js`, `wikimediaService.js`, `mapsKeyConfig.js`) AND `shubham/fare-estimator/fareEstimatorDefaults.js` (`CATBOOST_*`, `buildCatBoostPredictionPayload`, `calculateDaysLeft`) — **zero duplicated logic**. |

---

## Strict Boundary Between Operational Workflows and Journey Planner

A major architectural guarantee verified in `src/modules/journey-planner/`:
- **No accidental contamination of operational tables:** `MultiCityJourneyPlannerPage.jsx` imports `predictAirfare` (`recordHistory: false`) and `checkCatBoostHealth` from `predictionService.js`, and calls `optimizeSightseeingRoute` / `discoverCityAttractions` from `india-explorer/services/`. It does **not** import or call `createEvent`, `createBudget`, `createExpense`, `createBooking`, or `createEventProposal`.
- Therefore, testing family multi-city trips never pollutes corporate Event lists, Passenger manifests, Ledger expenses, or Payment receipts.
