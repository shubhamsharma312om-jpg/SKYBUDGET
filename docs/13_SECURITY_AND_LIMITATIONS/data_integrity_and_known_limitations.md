# Data Integrity & Known System Limitations

An honest accounting of SKYBUDGET's verified technical boundaries and non-goals:

---

## 1. Authentication & Authorization Boundary
- **No User Login / RBAC:** SKYBUDGET currently runs as a single-workspace application without user accounts, password/JWT authentication, or role-based access permissions. Any user with network access to the deployed app URL can read and modify workspace entities.

---

## 2. Planning Estimates vs. Confirmed Transactions
- **CatBoost Airfare (`1–49` Days Horizon):** Predictions represent regression outputs trained on historical Indian aviation data (`AI Predicted Fare – Not a Live Ticket Price`) and require `1 <= days_left <= 49`. Same-day flights or bookings >49 days ahead are rejected by schema bounds (`422`).
- **Multi-City Journey Planner Assumptions:**
  - `FLIGHT_PLANNING_WINDOWS` (`Morning ~09:30 planned slot`, etc.) represent planning time blocks, **not live airline GDS timetables**.
  - `Accommodation`, `Food`, and `Local Transportation` defaults (`cityCostAssumptions.js`, `cityTransportAssumptions.js`) are indicative INR ranges for trip budgeting, **not live hotel inventory or dynamic cab quotes**.
  - `REST_PERIOD` cards in `JourneyTimelineSection.jsx` explicitly state `"Not a live hotel booking"`.
  - Unverified attraction entry fees remain **`Not Available`** and are excluded from sums unless entered by the user.

---

## 3. Third-Party External Dependency Limitations
- **Render ML Microservice Cold Starts:** Free-tier hosting of `air-fare-predictor-catboost-7000.onrender.com` introduces up to `30–45s` wake latency after idle periods.
- **Google Maps Platform Quotas & Restrictions:** Browser keys (`VITE_GOOGLE_MAPS_API_KEY`) require Google Cloud HTTP referrer restrictions when hosted publicly. If daily Places API quota exhausts (`RESOURCE_EXHAUSTED`), live attraction discovery pauses for 15 minutes via the circuit breaker and falls back to curated offline attractions (`CURATED_FALLBACK`).
- **Google Places Storage Terms Compliance:** Discovered Places records live only in browser session memory (`SESSION_DISCOVERY_CACHE`) and are intentionally never cached in TiDB.
- **Public OSRM Server Availability:** `router.project-osrm.org` serves as a matrix and routing fallback with no SLA; if both Google Routes v2 and OSRM fail, `routingService.js` switches to unplotted `APPROXIMATE_FALLBACK` (`path: []`) and `transportEstimatorService.js` omits those segments from priced transport totals.
- **Payment Gateway Configuration Requirement:** Automated Razorpay order creation requires server `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`; without them, the app clearly operates in Demonstration Settlement mode without real money movement.
