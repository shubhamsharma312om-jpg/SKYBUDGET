# Frontend Forms, Validation & Error Handling

## 1. Layered Client-Side + Server-Side Validation

Every user form validates inputs immediately in React helpers before sending HTTP requests (and displays server `422`/`409` messages cleanly inside form alert banners):

| Form Module | Validation Rules & Source File |
|---|---|
| **AI Fare Estimator** (`fareEstimatorDefaults.js`) | Enforces `sourceCity != destinationCity`, valid ISO dates, `1 <= days_left <= 49`, `0 < duration <= 48`, and whitelisted airline/slot/stops/class enums (`validateEstimatorInputs`). |
| **Event Planner Fare & Budget** (`fareSummaryUtils.js`, `budgetPlannerUtils.js`) | Validates optional manual unit fare (`> 0`, `<= ₹25,00,000`), percentage discounts (`0–100%`), fixed discounts (`<= unit fare` or `<= group total`), non-negative category allocations, and non-negative additional charges. |
| **Passenger Modal** (`passengerUtils.js`) | Trims required `full_name`, validates email format, phone digit count (`7–15`), DOB bounds, and surfaces server `409` duplicate email/phone conflicts inline. |
| **Booking Flow** (`BookingFlowPage.jsx`) | Caps `ticket_count` (`1–500`), prevents `seatPreferences.length > ticketCount` or duplicate seats, validates organizer email/name when not Draft, and computes live client preview synced with `_compute_verified_pricing()` on backend. |
| **Multi-City Journey Planner** (`journeyValidation.js`, `budgetEstimatorService.js`, `transportEstimatorService.js`, `extrasEstimatorService.js`) | Validates `1–12` travellers, non-identical consecutive airports (`DEL != DEL`), chronological leg dates, `1–49` day CatBoost bounds per leg, strict non-negative parsing (`parseStrictNonNegativeNumber` clamping invalid negative inputs cleanly with visible amber warnings), and max contingency clamping (`0–50%`). |

---

## 2. Error, Loading & Empty States

- **Skeletons (`SkeletonCard`, `SkeletonTable`):** Rendered on cold loads in Dashboard, Financial Management, Reports, Travellers, Events, and My Bookings while background cache hydrates.
- **Retryable `ErrorState`:** Displayed whenever initial TiDB/FastAPI boot fails (`HTTP 503`/`504`/network error), preserving user filters and exposing one-click retry handlers.
- **External API Degradation:**
  - **CatBoost Render Cold Starts:** `FareEstimatorPage` shows a live status pill (`Connecting -> Connected / Unavailable`) and `48s` timeout guidance rather than spinning indefinitely or displaying fake fares.
  - **Google Maps / Places Auth or Quota Failures:** `window.gm_authFailure` listener captures map load issues without logging API keys, and `placesService.js` strips `AIza...` / `?key=...` strings via `sanitizeSecretFreeMessage()` before displaying any diagnostic alert.
