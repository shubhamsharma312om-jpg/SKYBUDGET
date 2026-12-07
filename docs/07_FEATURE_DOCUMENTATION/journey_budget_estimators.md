# Features: Multi-City Budget Estimators & Financial Dashboard

Covers **Accommodation**, **Food**, **Local Transportation**, **Attraction Tickets**, **Miscellaneous Expenses**, **Contingency**, **Complete Budget Dashboard**, and **Alternative Scenarios** inside `/india-explorer/journey-planner`.

---

## Feature 1: Accommodation & Food Budget Estimators
**Components:** `AccommodationBudgetSection.jsx`, `FoodBudgetSection.jsx`, `CityBudgetBreakdownSection.jsx` · **Service:** `budgetEstimatorService.js` + `cityCostAssumptions.js`.

- **Accommodation:**
  - Global controls: Category tier (`Budget`, `Standard`, `Premium`) and `Occupancy Per Room` (`1–6`, default `2`).
  - Auto-calculates recommended rooms (`Math.ceil(travellers / occupancy)`), calendar stay nights (`deriveCityStayNights`), and city-tier nightly INR rates (`₹1,700–₹11,500` defaults across 6 cities).
  - Supports manual per-city overrides (`nights`, `rooms`, `roomRate`) with `DATES_INSUFFICIENT` flagging if one-way checkout dates are incomplete rather than inventing overnight charges.
- **Food & Dining:**
  - Global controls: Food tier (`Budget`, `Standard`, `Premium`) and `Meals Per Day` (`1–4`, baseline `3`).
  - Derives active `foodDays` from nights + local sightseeing hours (`>= 2h` same-day visit counts as `1` food day; `<2h` airport layover = `0`), scales base 3-meal rates linearly (`mealsPerDay / 3`), and allows per-city overrides (`foodDays`, `foodRatePerPerson`).

---

## Feature 2: Smart Local Transportation Cost Estimator
**Component:** `TransportBudgetSection.jsx` · **Service:** `transportEstimatorService.js` + `cityTransportAssumptions.js`.

- Reuses **only** already-computed Phase 4 road segments (`cityRoutesByStopId`), deduplicated by `(segmentIndex | kind | fromId | toId)` so airport transfers and return legs are never double-counted.
- Three transparent modes: **`Budget`** (Public transit, `PER_TRAVELLER`), **`Standard`** (App cab up to 4 pax, `PER_VEHICLE`), **`Premium`** (Private SUV up to 6 pax, `PER_VEHICLE`).
- Separates **Airport Transfer Cost** (toggleable `includeAirportTransfers`) from **Sightseeing Travel Cost**.
- **Zero Fake Road Fares Guarantee:** Only charges segments with `dataStatus === 'LIVE_ROAD_ROUTE'`. If a route is `APPROXIMATE_FALLBACK` (Haversine only), segments are explicitly marked `APPROXIMATE_UNAVAILABLE` and excluded from INR totals!

---

## Feature 3: Attraction Entry Tickets, Miscellaneous & Contingency
**Component:** `ExtrasBudgetSection.jsx` · **Service:** `extrasEstimatorService.js` + `attractionTicketFees.js`.

- **Attraction Tickets (`computeAttractionTicketsBudget`):** Deduplicates selected attractions across stops (`cityCode|placeId`), resolves curated verified tariffs (`VERIFIED_TARIFF`, e.g., Red Fort `₹50`, Victoria Memorial `₹50`, Bangalore Palace `₹230`) or public free landmarks (`VERIFIED_FREE` -> `₹0`), leaves unverified attractions explicitly as **`Not Available`** (excluded from sums), and lets users enter manual per-person estimates (`USER_OVERRIDE`).
- **Miscellaneous (`computeMiscellaneousBudget`):** Built-in categories (`Shopping Allowance`, `Snacks & Refreshments`, `Parking & Toll Fees`, `Local Incidental Expenses`) + unlimited dynamic user custom rows, each toggleable between `PER_PERSON` (× travellers) and `FIXED_GROUP`.
- **Contingency (`computeContingencyAllowance`):** Configurable emergency buffer (`0–50%`, default `10%`) applied strictly over `applicableExpensesBase` (non-null available trip categories).

---

## Feature 4: Smart Complete Journey Financial Dashboard
**Component:** `JourneyBudgetDashboardSection.jsx` · **Service:** `journeyDashboardService.js`.

1. **Grand Total & Per-Traveller KPIs:** Displays `Grand Total Estimate = Airfare + Accommodation + Food + Local Transport + Attraction Tickets + Miscellaneous + Contingency`, `Cost Per Traveller`, and honest **`Partial` warnings** whenever any Airfare leg, Road route, or Ticket fee is unavailable.
2. **Budget Target Monitoring (`evaluateUserBudgetStatus`):** Compare against user-entered `maxAvailableBudget` showing utilization % and status tiers (`Comfortable <70%`, `Within 70–89.9%`, `Near Limit 90–100%`, `Over Budget >100%`).
3. **Interactive Category Distribution (`Recharts` Bar/Donut):** Exact Hamilton largest-remainder percentage apportionment (`allocateExactPercentages`) guaranteeing non-zero slices sum to strictly `100.0%`.
4. **City-by-City Expense Comparison & Highest-Cost Highlight:** Ranks non-airfare spend across selected cities cleanly.
5. **Smart Alerts & Optimization Insights (`generateSmartBudgetAlerts`, `generateOptimizationInsights`):** Flags dominant categories (`>=40%`), high ground transport (`>=15%`), budget overruns, and modeled savings opportunities (e.g., Standard vs Budget tier).
6. **Three Non-Mutating Travel Scenarios (`computeBudgetScenarios`):** Shows `Budget Travel`, `Standard Travel`, and `Premium Travel` totals side-by-side keeping CatBoost Airfare constant without altering active user state or firing extra ML calls.
