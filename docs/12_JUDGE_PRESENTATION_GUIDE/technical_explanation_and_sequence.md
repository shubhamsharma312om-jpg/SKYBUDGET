# Presentation Sequence & Key Technical Talking Points

## Recommended 8–10 Minute Judge Demonstration Flow

| Time | Screen / Module | Route | Core Proof Point for Judges |
|---|---|---|---|
| **0:00 – 1:00** | Architecture & Overview | `/` (`Dashboard`) | Dual workflows + Live TiDB SSL + CatBoost health status |
| **1:00 – 2:30** | AI Fare Estimator | `/fare-estimator` | Exact 10-feature CatBoost contract, concurrency guard (`max=2`), Airline/Date comparison |
| **2:30 – 4:15** | Proposals, Booking & Receipts | `/booking` -> `/events` -> `/my-bookings` | Price-tamper guard, 3-3 CabinSeatMap, atomic unpaid Event+Booking, `Not Paid` receipt lock (`409`), 3 Proposal templates -> `Paid` unlock |
| **4:15 – 5:30** | Financial Control & Alerts | `/financial-management`, `/notifications`, `/reports` | `75%`/`90%`/`100%` alerts, category charts, `.pdf`/`.xlsx`/`.csv` exports |
| **5:30 – 7:00** | Smart India Explorer | `/india-explorer` -> `/india-explorer/:citySlug` | 6 hubs, Places v1 circuit breaker + curated fallback, scored Wikimedia photos + Route Optimizer (`Routes v2`/`OSRM` + 2-opt) |
| **7:00 – 9:00** | Multi-City Journey & Dashboard | `/india-explorer/journey-planner` | Multi-leg CatBoost flights, Flight Arcs vs Road Map, Complete Budget Dashboard, Budget Scenarios, Day-Wise Itinerary & 8-Section Vector PDF |
| **9:00 – 10:00** | Security, Honesty & Q&A | `/settings` | Env isolation, Razorpay HMAC-SHA256 verification, zero fake prices/receipts, honest system boundaries |

---

## Top 5 Engineering Differentiators to Highlight to Technical Judges

1. **Zero Fake Financial Numbers:** Missing ML fares, approximate Haversine road routes, and unverified attraction tickets are never silently priced as `₹0` in display KPIs—they are surfaced transparently as `Unavailable` / `Not Available` with explicit `Partial` total flags.
2. **Server-Side Integrity Over Client Trust:** Bookings validate CatBoost quotes against stored `PRED-xxxxxxxx` history (`verify_prediction_integrity`), recalculate discounts/totals server-side in `Decimal` (`ROUND_HALF_UP`), use idempotency keys, and verify Razorpay webhooks/signatures via `hmac.compare_digest`.
3. **Production-Resilient External API Architecture:** Google Places quotas trigger an automatic 15-minute `RESOURCE_EXHAUSTED` circuit breaker backed by 6-city curated fallbacks without rotating API keys to evade limits; Google Routes v2 falls back smoothly to OSRM driving routes; Render ML cold starts are guarded by matching `45s / 48s / 52s` timeout layers.
4. **Zero N+1 Database Patterns & Non-Destructive Audit Preservation:** Backend batch-loads junction rosters, budgets, expenses, bookings, and proposals in consolidated queries, while preserving financial rows (`ON DELETE SET NULL`) if parent events/passengers are removed.
5. **100% Client-Side Vector PDF 1.4 Engines:** All exported proposals, booking receipts, fare certificates, financial audits, and 8-section journey reports generate crisp printable vector PDF byte streams directly in JavaScript without headless browser dependencies.
