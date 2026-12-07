# Extras, Contingency, Grand Total & Worked Numerical Example

Sources: `src/modules/journey-planner/services/extrasEstimatorService.js`, `budgetEstimatorService.js`, and `journeyDashboardService.js`.

---

## 1. Attraction Entry Tickets Calculation (`computeAttractionTicketsBudget`)

- **Deduplication:** Tracks unique `${cityCode}|${place.id}` across the journey so visiting or revisiting an attraction never charges entry twice (`duplicateSkippedCount`).
- **Fee Status Resolution (`resolveVerifiedAttractionFee`):**
  1. `USER_OVERRIDE`: Valid manual integer override entered -> `groupTotal = feePerPerson * safePax`.
  2. `VERIFIED_FREE`: Verified free monument/temple/beach -> `feePerPerson = 0`, `groupTotal = 0`.
  3. `VERIFIED_TARIFF`: Official curated tariff (e.g., Red Fort `₹50`, Qutub Minar `₹40`) -> `groupTotal = feePerPerson * safePax`.
  4. `NOT_AVAILABLE`: Any attraction without verified/entered pricing -> `feePerPerson = null`, `groupTotal = null` (**excluded from total, displayed `"Not Available"`**).
- **Overall Tickets Total:** Sum of non-null `groupTotal` items; returns `null` if zero selected attractions have verified/overridden fees (`NO_ATTRACTIONS_SELECTED` / `FEES_UNAVAILABLE`).

---

## 2. Miscellaneous Expenses Calculation (`computeMiscellaneousBudget`)

Covers built-in items (`Shopping Allowance`, `Snacks & Refreshments`, `Parking & Toll Fees`, `Local Incidental Expenses`) plus custom user items:
```text
RowTotal = (billingType === 'PER_PERSON') ? (unitAmount * travellers) : unitAmount
totalMiscEstimate = SUM(all non-negative categoryRows + customRows)
```

---

## 3. Contingency Buffer & Exact Grand Total Equations (`computeFullJourneyBudget`)

Verified verbatim from `budgetEstimatorService.js` lines 469–486:

### Step 1: Available Expenses Base (Null-Safe, Zero Double-Counting)
```text
applicableExpensesBase =
    (airfareEstimate ?? 0)
  + accommodationEstimate
  + foodEstimate
  + (localTransportEstimate ?? 0)
  + (attractionTicketsEstimate ?? 0)
  + miscEstimate
```
*(Notice: null categories contribute `0` inside `applicableExpensesBase` ONLY for summing known expenses, while remaining explicitly marked `Unavailable` in totals, cards, and dashboard alerts.)*

### Step 2: Emergency Contingency Allowance
`contingencyPct` (`C%`) is bounded strictly **`0% <= C% <= 50%`** (default **`10%`**) and rounded to 1 decimal place:
```text
contingencyEstimate = (applicableExpensesBase > 0 && C% > 0)
  ? Math.round((applicableExpensesBase * C%) / 100)
  : 0
```

### Step 3: Exact Grand Total & Cost Per Traveller
```text
Grand Total =
    Airfare
  + Accommodation
  + Food
  + Local Transportation
  + Attraction Tickets
  + Miscellaneous Expenses
  + Contingency
```
*(In code: `grandTotalEstimate = applicableExpensesBase + contingencyInfo.amount`)*

```text
estimatedCostPerTraveller = (travellers > 0)
  ? Math.round(grandTotalEstimate / travellers)
  : grandTotalEstimate
```

---

## 4. Dashboard Allocation Percentages (`allocateExactPercentages`) & Budget Target Utilization

- **Hamilton (Largest-Remainder) Apportionment:** Used in `journeyDashboardService.js` for category donut/bar percentages (`0.1%` resolution):
  1. Compute exact tenths `v / total * 1000` for every non-zero category.
  2. Floor each down (`Math.floor`), count remainder tenths (`1000 - sum(floored)`), and distribute `+1` tenth (`+0.1%`) in descending order of fractional remainders.
  3. **Guarantee:** Every active chart's percentages ALWAYS sum strictly to **`100.0%`**, without distorting any INR rupee amount.
- **Target Budget Evaluation (`evaluateUserBudgetStatus`):**
  ```text
  utilizationPct  = Math.round((grandTotalEstimate / maxBudget) * 1000) / 10
  remainingBudget = Math.round(maxBudget - grandTotalEstimate)
  Tiers: Comfortable (<70%) | Within (70–89.9%) | Near Limit (90–100%) | Over Budget (>100%)
  ```

---

## 5. Complete End-to-End Numerical Journey Example (`2` Travellers · Standard Tier · `10%` Contingency)

Assume a trip `HYD -> DEL (2 nights) -> BOM (2 nights)`:
1. **CatBoost Airfare (`2` legs × `2` pax):** Leg 1 (`₹4,850 * 2 = ₹9,700`) + Leg 2 (`₹5,200 * 2 = ₹10,400`) = **`₹20,100`**
2. **Accommodation (`1` room, Standard):** Delhi `2 * ₹4,600 = ₹9,200` + Mumbai `2 * ₹5,200 = ₹10,400` = **`₹19,600`**
3. **Food (`2` pax, `3` meals/day, Standard):** Delhi `2 * 2 * ₹1,500 = ₹6,000` + Mumbai `2 * 2 * ₹1,600 = ₹6,400` = **`₹12,400`**
4. **Local Transport (`1` cab, Live Road Routes):** Delhi `₹1,840` + Mumbai `₹2,160` = **`₹4,000`**
5. **Attraction Tickets (`2` pax):** Red Fort (`2 * ₹50 = ₹100`) + Qutub Minar (`2 * ₹40 = ₹80`) + India Gate (`₹0` verified free) + Elephanta (`2 * ₹40 = ₹80`) = **`₹260`**
6. **Miscellaneous:** Snacks (`₹250/person * 2 = ₹500`) + Shopping (`₹2,000` group) = **`₹2,500`**
- **`applicableExpensesBase`** = `20,100 + 19,600 + 12,400 + 4,000 + 260 + 2,500` = **`₹58,860`**
- **`contingencyEstimate` (`10%`)** = `Math.round(58,860 * 0.10)` = **`₹5,886`**
- **`Grand Total Estimate`** = `58,860 + 5,886` = **`₹64,746`**
- **`Cost Per Traveller`** = `Math.round(64,746 / 2)` = **`₹32,373 / traveller`**
- **Budget Target Comparison (Target = `₹75,000`):** Utilization = `86.3%` (`Within Budget`), Remaining Buffer = `₹10,254`.
