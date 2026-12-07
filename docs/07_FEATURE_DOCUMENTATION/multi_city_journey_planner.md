# Feature: Multi-City Journey Planner

Route: `/india-explorer/journey-planner` (`MultiCityJourneyPlannerPage.jsx` + `src/modules/journey-planner/`).

---

## A. Feature Introduction
Transforms SKYBUDGET's 6-city hubs, CatBoost airfare model, attraction discovery, and road route optimizer into an integrated **continuous multi-city journey planner** designed for families and group planners travelling sequentially across India (e.g., `Hyderabad -> Delhi -> Mumbai` or all 6 hubs) while keeping completely separate from operational Event/Booking DB tables.

## B. Why It Is Needed
Planning a multi-city Indian itinerary involves coordinating consecutive flight legs within CatBoost's lead-time horizon, gauging realistic same-day transit vs. multi-day sightseeing hours in each city, inspecting flight arcs separately from local ground routes, and combining every cost category cleanly without double-counting.

## C. Intended User
Travel planners, families, and corporate coordinators exploring multi-city India itineraries.

---

## D. Step-by-Step User Workflow
1. Open **Multi-City Journey** from the sidebar (`/india-explorer/journey-planner`).
2. **Journey Sequence (`JourneyBuilderCard.jsx`):**
   - Load a quick preset (`buildPresetJourney`: default 3-city trip, `two-city`, or `six-city` all-India circuit) OR configure custom Origin + Destination sequence, `Move Up/Down`, `Add/Remove City`, `travellers` (`1–12`), `bookingDate`, optional `includeOriginSightseeing`, and optional `includeReturn` leg.
   - Configure per-leg carrier preferences (`airline`, `flight`, `departureTime`, `arrivalTime`, `stops`, `classType`, `duration`).
3. **Predict Airfare (`FlightEstimatesSection.jsx`):** Click **Estimate Multi-City Airfare**. Calls `estimateMultiCityFlightFares()` -> runs CatBoost for every valid leg (`recordHistory: false`, `useCache: true`) and sums estimated group totals cleanly.
4. **Explore Combined Air + Ground Map (`MultiCityJourneyMap.jsx`):** View violet dashed **Flight Connection Arcs** (`#7C3AED` computed via `buildFlightArcCoordinates` Bezier offsets), teal dashed **Airport Transfers** (`#0F766E`), and solid blue **City Sightseeing Road Routes** (`#2563EB`), with one-click `"Inspect Local Streets"` city street-level zoom buttons.
5. **City-by-City Sightseeing (`CitySightseeingPlannerSection.jsx`):** Switch city tabs (`activeStopId`), toggle attractions discovered by `placesService.js` + `wikimediaService.js`, set pace (`compact`/`balanced`/`relaxed`), and click **Optimize City Route** (reusing Phase 4 `optimizeSightseeingRoute()`).
6. **Review Budgets & Itinerary:** Continue down the page to Local Transport (`TransportBudgetSection`), Phase 10 Day-Wise Itinerary (`JourneyTimelineSection`), Accommodation (`AccommodationBudgetSection`), Food (`FoodBudgetSection`), City Breakdown (`CityBudgetBreakdownSection`), Extras/Contingency (`ExtrasBudgetSection`), Complete Dashboard (`JourneyBudgetDashboardSection`), and PDF export (`journeyBudgetReportPdf.js`).

---

## E–F. User Inputs & Strict Journey Validation (`journeyValidation.js`)
`validateAndAnalyzeJourney(journey)` enforces:
- `travellers`: integer `1–12`.
- At least 2 stops (`origin + >=1 destination`), all belonging to the 6 supported SKYBUDGET codes (`DEL`, `BOM`, `BLR`, `CCU`, `HYD`, `MAA`).
- Adjacent stops must differ (`HYD -> HYD` rejected per leg).
- Every flight leg must satisfy valid calendar ISO date, `departureDate >= bookingDate`, **`1 <= days_left <= 49`**, **`0 < duration <= 48`**, and chronological sequence (`leg[i].departureDate >= leg[i-1].departureDate`).
- **Same-Day Layover Advisories:** Automatically warns if two flights fall on the same date (`layoverMins < 90` flags zero sightseeing time).
- **Available Sightseeing Window Derivation (`cityWindows`):** Computes `availableHours` per city transparently from arrival slot duration, same-day flight departures, or overnight stay spans.

## G–M. Frontend Architecture & Zero Backend Pollution
- **Orchestrator:** `MultiCityJourneyPlannerPage.jsx` holds centralized React state (`journey`, `flightPredictionState`, `selectedAttractionsByStopId`, `cityRoutesByStopId`, `cityPaceByStopId`, `cityStartTimeByStopId`, `attractionDayOffsetByStopId`, `budgetState`, `transportState`, `extrasState`, `maxAvailableBudget`, `focusCityRequest`).
- **ML Integration Only:** Talks only to `/api/fare/health` & `/api/fare/predict` (`recordHistory=false`), plus direct browser calls to Google Places / Routes / OSRM / Wikimedia. Zero writes to operational Event, Booking, Budget, Expense, or Proposal tables.

## N. Practical Example
A 2-traveller trip (`HYD -> DEL` Day+7 `Indigo Economy` + `DEL -> BOM` Day+9 `Air_India Economy` ending Day+11) generates 2 flight legs (`catBoostReady: true`), assigns ~6h+ arrival/full-day windows in Delhi and Mumbai, prices both CatBoost flights cleanly, plots 2 curved violet flight arcs across India, and feeds computed dates/windows/routes reactively into every downstream budget estimator.
