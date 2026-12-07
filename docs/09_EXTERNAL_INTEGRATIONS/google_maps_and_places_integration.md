# Google Maps JavaScript & Google Places API (New) Integration

Sources: `src/modules/india-explorer/services/mapsKeyConfig.js`, `placesService.js`, `src/modules/india-explorer/data/curatedFallbackAttractions.js`, and `MultiCityJourneyMap.jsx`.

---

## 1. APIs Used & Client Responsibilities

1. **Google Maps JavaScript API (`@vis.gl/react-google-maps` v1.10.2):**
   - Renders interactive maps (`<APIProvider>`, `<Map mapId="DEMO_MAP_ID">`, `<AdvancedMarker>`, `<InfoWindow>`) on `/india-explorer`, `/india-explorer/:citySlug`, and `/india-explorer/journey-planner`.
   - Supports `roadmap`, `satellite`, `hybrid`, and `terrain` base maps plus global `window.gm_authFailure` authentication listeners.
2. **Google Places API (New) (`https://places.googleapis.com/v1`):**
   - Called by `placesService.js` (`discoverCityAttractions`, `searchCityAttractionsByText`) via `POST /v1/places:searchText` and `POST /v1/places:searchNearby` using restricted header `X-Goog-Api-Key` and strict `X-Goog-FieldMask` (18 fields including `places.id`, `places.displayName`, `places.location`, `places.regularOpeningHours`, `places.rating`, `places.photos`, etc.).
   - Query execution runs in controlled batches of `2` categories (`ATTRACTION_CATEGORIES`), deduplicates by Google `place.id`, enforces per-city boundary checks (`maxDistanceFromCenterKm` `55–65 km` + competing city-name exclusion), and stores normalized objects strictly in **session memory** (`SESSION_DISCOVERY_CACHE`, never written to TiDB).

---

## 2. Primary & Backup API Key Slot Architecture (`mapsKeyConfig.js`)

- Environment variables:
  - `VITE_GOOGLE_MAPS_API_KEY` (Primary slot)
  - `VITE_GOOGLE_MAPS_API_KEY_BACKUP` (Secondary Demo slot)
  - Optional `VITE_GOOGLE_MAPS_ACTIVE_KEY_SLOT` (`"primary"` | `"backup"`)
- **Explicit Slot Selection & Quota Ethics:**  
  `getExplicitMapsKeySlot()` selects `"primary"` by default (or an explicit `sessionStorage` / env slot override). **It NEVER automatically rotates keys on `429` or `RESOURCE_EXHAUSTED` to evade API quota limits.** Both primary and backup keys are never logged, and `sanitizeSecretFreeMessage()` scrubs `AIza...` tokens or `?key=` params before any error reaches UI banners.

---

## 3. Quota Circuit Breaker (`CLOSED` -> `OPEN` -> `HALF_OPEN`) & Fallbacks

Implemented inside `placesService.js` and persisted across page reloads in `sessionStorage` (`skybudget:places-circuit-breaker-v1`):

1. **`CLOSED` (Normal):** Live Google Places calls proceed cleanly.
2. **`OPEN` (Quota Tripped):** If Google Places returns `HTTP 429` or `RESOURCE_EXHAUSTED`, retry loops abort immediately (`isResourceExhaustedError`), `tripPlacesCircuitBreaker()` sets a **15-minute cooldown** (`DEFAULT_COOLDOWN_MS = 15 * 60 * 1000`), and subsequent city/search calls short-circuit before hitting the network.
3. **`HALF_OPEN` (Recovery Probe):** Once the cooldown expires (`Date.now() >= cooldownUntil`), `getPlacesCircuitBreakerState()` transitions to `HALF_OPEN`; the next successful Places response resets to `CLOSED`.
4. **Curated Offline Fallbacks (`curatedFallbackAttractions.js`):** When circuit breaker is `OPEN` or keys are missing, `buildFallbackDiscoveryPayload()` serves verified offline attractions across all 6 Indian hubs (`DEL`, `BOM`, `BLR`, `CCU`, `HYD`, `MAA`) and all 6 categories, labeled cleanly `CURATED_FALLBACK` (and `searchCityAttractionsByText()` filters local cached/curated records instead of failing).
