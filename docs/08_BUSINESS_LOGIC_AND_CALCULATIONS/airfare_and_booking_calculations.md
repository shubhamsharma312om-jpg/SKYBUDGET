# Airfare & Booking Pricing Calculations

Sources: `src/modules/pranay/event-planning/fareSummaryUtils.js`, `src/modules/shubham/booking/bookingUtils.js`, and `backend/app/services/booking_service.py` (`_compute_verified_pricing`).

---

## 1. CatBoost Unit Fare & Lead Time Calculation

- **Lead Time (`days_left`):**
  ```text
  days_left = round((UTC(departureDate) - UTC(bookingDate)) / 86,400,000 ms)
  Bounds: 1 <= days_left <= 49
  ```
- **Active Unit Fare Resolution:**
  - If `fare_source_type == "CATBOOST_PREDICTED"`: `unit_fare = roundINR2(predicted_fare_per_ticket)` (cross-checked server-side within `±₹0.05` against stored `PRED-xxxxxxxx` history).
  - If `fare_source_type == "USER_ENTERED"`: `unit_fare = roundINR2(manualFareInput)`, strictly `> ₹0` and `<= ₹25,00,000`.

---

## 2. Group Base Fare, Discounts & Final Payable Total

**Variables:**
- `U` = `unit_fare_inr` (`Decimal`, rounded half-up to 2 decimal places)
- `N` = `ticket_count` (integer, `1 <= N <= 500`)
- `D_val` = `discount_input_value` (`>= 0`)
- `A` = `additional_charges_inr` (`>= 0`, e.g., baggage/taxes/service fee)

**Exact Step-by-Step Server Formula (`_compute_verified_pricing`):**

1. **Base Group Total (`B`):**
   ```text
   B = round2(U * N)
   ```
2. **Discount Amount (`Disc`):**
   - If `discount_type == "NONE"`: `Disc = 0.00`
   - If `discount_type == "PERCENTAGE"` (`0 <= D_val <= 100`):
     - `scope == "PER_PASSENGER"`: `per_pax_disc = round2(U * (D_val / 100))`, `Disc = round2(per_pax_disc * N)`
     - `scope == "ENTIRE_GROUP"`: `Disc = round2(B * (D_val / 100))`
   - If `discount_type == "FIXED_INR"`:
     - `scope == "PER_PASSENGER"` (must satisfy `D_val <= U`): `Disc = round2(D_val * N)`
     - `scope == "ENTIRE_GROUP"` (must satisfy `D_val <= B`): `Disc = round2(D_val)`
   - **Cap Safety:** `Disc = min(Disc, B)`
3. **Final Payable Amount (`F`) & Effective Per-Ticket Average (`Avg`):**
   ```text
   F   = round2(max(0.00, B - Disc + A))
   Avg = round2(F / max(1, N))
   ```

---

## 3. Multi-City Airfare Total Calculation (`journeyPlannerService.js`)

For a multi-city journey with `L` consecutive legs and `P` travellers (`1 <= P <= 12`):
- Per leg `k`:
  - `perTravellerFare_k = Math.round(predicted_price_k)` (only when CatBoost status == `ESTIMATED`)
  - `totalFare_k = perTravellerFare_k * P`
- Journey Airfare Total (`budgetEstimatorService.js`):
  ```text
  airfareEstimate = SUM(totalFare_k for all legs where status == 'ESTIMATED')
  If 0 legs succeeded -> airfareEstimate = null (displayed as Unavailable, never ₹0)
  ```

---

## 4. Worked Booking Example

- Unit CatBoost fare `U = ₹6,428.50`, `N = 10` delegates, `discount_type = "PERCENTAGE"`, `discount_scope = "PER_PASSENGER"`, `D_val = 10%`, additional convenience fee `A = ₹2,500.00`:
  1. `B = 6,428.50 * 10 = ₹64,285.00`
  2. `per_pax_disc = round2(6,428.50 * 0.10) = ₹642.85` -> `Disc = 642.85 * 10 = ₹6,428.50`
  3. `F = 64,285.00 - 6,428.50 + 2,500.00 = ₹60,356.50`
  4. `Avg = ₹6,035.65` per delegate.
