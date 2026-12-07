# Hospitality & Local Ground Transportation Calculations

Sources: `src/modules/journey-planner/services/budgetEstimatorService.js`, `transportEstimatorService.js`, `data/cityCostAssumptions.js`, and `data/cityTransportAssumptions.js`.

---

## 1. Accommodation Calculation (`computeFullJourneyBudget`)

**Inputs per City Stop:**
- `travellers` (`P`, clamped `1–12`), `occupancyPerRoom` (`O`, `1–6`, default `2`)
- `cityWindow` (`arrivalDate`, `departureDate`, `sequenceIndex`, `availableHours`), `category` (`budget` | `standard` | `premium`)
- Optional per-city overrides: `nights`, `rooms`, `roomRate`

**Exact Formulas:**
1. **Recommended Rooms (`R_rec`):**
   ```text
   R_rec = Math.ceil(P / O)
   ```
2. **Derived Stay Nights (`N_stay` via `deriveCityStayNights`):**
   - If origin city departure-only (`sequenceIndex == 0` and no arrival/hours): `N_stay = 0`.
   - If final one-way stop lacks checkout date (`isLastStop && !includeReturn && !finalCityStayEndDate`): `N_stay = null` (`DATES_INSUFFICIENT`, treated as `calcNights = 0` with prompt instead of guessing nights).
   - Otherwise `deltaDays = diffCalendarDays(arrivalDate, departureDate)`: if `deltaDays == 0` -> `0` nights (same-day visit); else `N_stay = deltaDays`.
3. **Effective Nightly Rate (`Rate_room`):** Resolves manual integer override if valid non-negative, else `CITY_COST_ASSUMPTIONS[cityCode].accommodationPerRoomPerNight[category].defaultRate`.
4. **City Accommodation Subtotal (`Acc_city`):**
   ```text
   Acc_city = Math.max(0, Math.round(calcNights * effectiveRooms * Rate_room))
   ```

---

## 2. Food & Dining Calculation (`computeFullJourneyBudget`)

**Inputs:** `travellers` (`P`), `mealsPerDay` (`M`, `1–4`, baseline `BASELINE_MEALS_PER_DAY = 3`), `foodCategory` (`budget` | `standard` | `premium`), manual overrides (`foodDays`, `foodRatePerPerson`).

**Exact Formulas:**
1. **Derived Food Days (`D_food` via `deriveCityFoodDays`):**
   - Origin departure-only: `0` days.
   - Same-day visit (`N_stay == 0`) with `availableHours >= 2`: `1` food day (`<2h` layover = `0`).
   - Multi-day stay (`N_stay >= 1`): `D_food = N_stay`.
2. **Meals-Per-Day Scaling Factor (`Scale_meals`):**
   ```text
   defaultFoodRate = Math.round(baselineThreeMealRate * (M / 3))
   ```
3. **City Food Subtotal (`Food_city`):**
   ```text
   Food_city = Math.max(0, Math.round(effectiveFoodRate * P * calcFoodDays))
   ```

---

## 3. Local Transportation Calculation (`computeCityTransportCost`)

**Strict Rule:** Calculates fares strictly over deduplicated Phase 4 segments with `seg.dataStatus === 'LIVE_ROAD_ROUTE'`. Approximate Haversine segments (`APPROXIMATE_FALLBACK`) return `legCost = null` and are excluded!

**Inputs:** `travellers` (`P`), `mode` (`budget` | `standard` | `premium`), `baseFare`, `perKmRate`, `minFare`, `airportTripSurcharge`, `includeAirportTransfers` (boolean).

**Exact Step-by-Step Formula:**
1. **Unit Multiplier (`Mult` via `getTransportUnitMultiplier`):**
   - `budget` (`PER_TRAVELLER`, capacity `1`): `Mult = P` passenger tickets.
   - `standard` (`PER_VEHICLE`, capacity `4`): `Mult = Math.ceil(P / 4)` cabs.
   - `premium` (`PER_VEHICLE`, capacity `6`): `Mult = Math.ceil(P / 6)` SUVs.
2. **Per Road Segment Fare (`LegCost_s`):**
   ```text
   rawSingleUnit  = baseFare + (segmentDistanceKm * perKmRate)
   effectiveMin   = hasManualOverride ? baseFare : minFare
   withMin        = Math.max(effectiveMin, rawSingleUnit)
   withSurcharge  = isAirportLeg ? (withMin + airportTripSurcharge) : withMin
   LegCost_s      = Math.max(0, Math.round(withSurcharge)) * Mult
   ```
   *(Where `isAirportLeg` is true for `AIRPORT_TRANSFER` or `AIRPORT_RETURN`; `0` if `includeAirportTransfers == false`.)*
3. **City Transport Total:**
   - Sum of `airportTransferCost + sightseeingTransportCost` across priced `LIVE_ROAD_ROUTE` legs.
   - If `0` live road legs exist for a city -> `totalCityTransportCost = null` (`ROUTE_UNOPTIMIZED` / `DISTANCE_UNAVAILABLE`), NEVER `₹0`.

---

## 4. Worked City Example (Delhi · `2` Travellers · Standard Tier · `2` Nights · `2` Meals/Day)

- **Accommodation (`DEL` Standard default `₹4,600/night`):**
  - `Rooms = ceil(2 / 2) = 1` · `Nights = 2` -> `Acc_DEL = 2 * 1 * 4600 = ₹9,200`
- **Food (`DEL` Standard 3-meal baseline `₹1,500` scaled to `2` meals/day):**
  - `FoodRate = round(1500 * (2 / 3)) = ₹1,000/person/day` · `Food_DEL = 1000 * 2 * 2 = ₹4,000`
- **Local Transport (`DEL` Standard Cab: `base=₹60, rate=₹18/km, min=₹120, airportSurcharge=₹140`, `1` cab):**
  - Airport -> Red Fort (`21.5 km` live road): `max(120, 60 + 21.5*18) + 140 = 447 + 140 = ₹587 * 1 = ₹587`.
  - Red Fort -> India Gate (`4.5 km` sightseeing): `max(120, 60 + 4.5*18) = max(120, 141) = ₹141 * 1 = ₹141`.
