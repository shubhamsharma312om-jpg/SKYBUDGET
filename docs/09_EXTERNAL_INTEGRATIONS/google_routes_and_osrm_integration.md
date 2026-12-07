# Google Routes API v2 & OSRM Routing Integration

Source: `src/modules/india-explorer/services/routingService.js` (`optimizeSightseeingRoute`).

---

## 1. Two-Stage Hybrid Road Optimization Architecture

SKYBUDGET optimizes intra-city local sightseeing loops (`Airport -> Stop 1 -> ... -> Stop N -> Airport`) in two distinct stages inside `routingService.js`:

### Stage 1: Distance Matrix & Heuristic Sequence Ordering
- **OSRM Table API (`GET https://router.project-osrm.org/table/v1/driving/{lon,lat;...}?annotations=distance,duration`):**  
  Fetches the full `N × N` real road driving distance & duration matrix in **1 batch request** (`SESSION_MATRIX_CACHE` cached).
- **Safe Matrix Fallback:** If OSRM Table is unreachable, `fetchRoadDistanceMatrix()` builds an ordering-only matrix via `calculateDistanceKm()` at `28 km/h` tagged explicitly `source: 'HAVERSINE_ORDER_ONLY'`.
- **Sequence Heuristic (`computeHeuristicSightseeingOrder`):**
  1. Constructs greedy nearest-neighbor route from Airport minimizing `roadMeters + fit.penaltyScore + returnBias - earlyCloseBonus`.
  2. Verified Google Places opening-hour checks (`getVerifiedHoursWindow`, `evaluateOpeningHourFit`) add `40000` penalty for `CLOSED_TODAY`, `22000` for `OUTSIDE_HOURS`, and `2500` for `CLOSES_SOON`, while `earlyCloseBonus` visits earlier-closing attractions first.
  3. Runs a `2-Opt` closed-loop refinement (`max 25 passes`, `> 150m` improvement threshold) reducing backtracking without introducing new opening-hour violations.

### Stage 2: Authoritative Road Geometry & Segment Telemetry
Once stop sequence is locked, `optimizeSightseeingRoute()` resolves turn-by-turn road legs using a strict three-tier priority chain:

1. **Primary — Google Routes API v2 (`POST https://routes.googleapis.com/directions/v2:computeRoutes`):**
   - Header `X-Goog-Api-Key`, `X-Goog-FieldMask: routes.duration,routes.distanceMeters,routes.legs.distanceMeters,routes.legs.duration,routes.legs.polyline.encodedPolyline`.
   - Body: `travelMode: 'DRIVE'`, `routingPreference: 'TRAFFIC_AWARE'`, `origin`, `intermediates`, `destination`.
   - Decodes Precision-5 polylines (`decodeEncodedPolyline()`) -> `dataStatus: 'LIVE_ROAD_ROUTE'`.
2. **Fallback — OSRM Public Driving Route (`GET https://router.project-osrm.org/route/v1/driving/{coords}?overview=false&steps=true&geometries=polyline`):**
   - Activated automatically if Google Routes API v2 errors or lacks a key.
   - Merges step-level Precision-5 road polylines cleanly -> `dataStatus: 'LIVE_ROAD_ROUTE'`.
3. **Final Safety Fallback — `buildApproximateFallbackLegs()`:**
   - Activated only if BOTH Google Routes v2 and public OSRM fail (`APPROXIMATE_FALLBACK`).
   - Computes Haversine distance assuming `25 km/h`, leaves polyline `path: []` **intentionally empty** so straight-line flight vectors are NEVER misdrawn as road geometry, and signals `transportEstimatorService.js` to exclude those legs from taxi fare totals (`APPROXIMATE_UNAVAILABLE`).

---

## 2. Caching & Limitations of Public Routing
- Results cache in `SESSION_ROUTE_CACHE` keyed by `cityCode|sortedIds|startTime|maxHours|pace` (`forceRecalculate` bypasses cache).
- **Public OSRM Notice:** `router.project-osrm.org` is a shared best-effort demo server without SLA guarantees; hence Google Routes API v2 acts as primary provider whenever configured, and failures never invent fake road lines.
