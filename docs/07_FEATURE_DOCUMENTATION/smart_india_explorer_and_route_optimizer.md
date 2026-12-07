# Features: Smart India Explorer & Sightseeing Route Optimizer

Covers `/india-explorer` (`SmartIndiaExplorerPage.jsx`), `/india-explorer/:citySlug` (`CityExplorationPage.jsx`), and `src/modules/india-explorer/`.

---

## Feature 1: Interactive 6-City Hub Map (`/india-explorer`)

### A–C. Overview, Need & User
Interactive Google Maps gateway showcasing SKYBUDGET's 6 domestic Indian airport destinations (**Delhi DEL**, **Mumbai BOM**, **Bangalore BLR**, **Kolkata CCU**, **Hyderabad HYD**, **Chennai MAA**) for travel coordinators, corporate groups, and leisure families.

### D–N. Workflow & Implementation
1. Open `/india-explorer`. `@vis.gl/react-google-maps` renders an India-centered map (`21.1458, 79.0882`, zoom `5`) with roadmap/satellite/hybrid/terrain switcher.
2. Click any custom airport marker (`CityAirportMarker.jsx`) or info card (`CityInfoCard.jsx`) to view exact WGS-84 airport coordinates (`formatCoordinates`), hub accent styling, and city center reference.
3. Click **Explore City Attractions** to navigate to `/india-explorer/:citySlug` or **Launch Multi-City Journey Planner** (`/india-explorer/journey-planner`).

---

## Feature 2: 6-City Attraction Discovery & Wikimedia Photographs (`/india-explorer/:citySlug`)

### A. Feature Introduction
Live geospatial discovery engine retrieving 6–10 attractions per category across **6 attraction categories** for any of the 6 hubs, paired asynchronously with genuine, license-attributed photography from Wikimedia Commons.

### B–F. Workflow, Categories & Validation
1. Selecting a city triggers `discoverCityAttractions(cityHub)` (`placesService.js`).
2. Categories queried in batches of 2 (`attractionCategories.js`):
   - `heritage` (`Historical & Heritage`)
   - `temples` (`Temples & Devotional`)
   - `museums` (`Museums & Cultural`)
   - `nature` (`Lakes, Parks & Nature`)
   - `family` (`Family Entertainment`)
   - `popular` (`Popular Tourist Destinations`)
3. Geographic boundary validation inside `normalizePlaceRecord()`: rejects any result farther than `maxDistanceFromCenterKm` (`55–65 km`) or whose formatted address mentions a competing supported city without matching local `geoAliases`.
4. Interactive filtering by category (`AttractionCategoryFilter.jsx`), custom text search (`searchCityAttractionsByText`), rating sort, map marker inspection (`AttractionMapMarker.jsx`), and full details drawer (`AttractionDetailsPanel.jsx` showing Google opening hours, ratings, distance from airport/center, photography attribution & license links).

### G–N. Implementation, Photo Enrichment & Fallbacks
- **Discovery:** `placesService.js` queries Google Places API (New) (`places:searchText` & `places:searchNearby`), caching per session (`SESSION_DISCOVERY_CACHE`). Never writes Google Places rows into TiDB.
- **Circuit Breaker & Curated Fallback:** If `HTTP 429 / RESOURCE_EXHAUSTED` occurs, `tripPlacesCircuitBreaker()` opens for 15 minutes (`DEFAULT_COOLDOWN_MS`) and serves rich verified attractions from `curatedFallbackAttractions.js` (`CURATED_FALLBACK` badge shown transparently).
- **Photo Enrichment:** Because demo Places keys omit or limit Places photos cleanly, `wikimediaService.js` queries `https://commons.wikimedia.org/w/api.php` sequentially (`concurrency=1`, `200ms` gap) using curated place aliases + confidence scoring (`score >= 62`), attaching image thumbnails, original URLs, description links, photographer credits, and Creative Commons license URLs (`CityAttractionCard.jsx`).

---

## Feature 3: Intelligent Sightseeing Route Optimizer

### A–C. Overview, Need & User
Computes a practical round-trip local road sightseeing itinerary (**City Airport -> Ordered Attractions -> City Airport**) inside `CityExplorationPage.jsx` (`RouteOptimizerPanel.jsx`) and reuses the exact same engine inside `MultiCityJourneyPlannerPage.jsx`.

### D–N. Workflow, Math & Implementation (`routingService.js`)
1. **Inputs:** Selected attractions, starting time (default `09:00 AM` = `540` min), available hours (`maxHours`), and pace (`compact` = `0.75x`, `balanced` = `1.0x`, `relaxed` = `1.25x` applied over category base stay times: Museums `90m`, Family `120m`, Temples `45m`, Heritage/Nature/Popular `60m`, rounded to `5m`, minimum `25m`).
2. **Matrix & Ordering:** Fetches ONE N×N road distance/duration matrix via `OSRM Table API` (falling back to Haversine ordering matrix only if OSRM Table fails), then runs `computeHeuristicSightseeingOrder()` (nearest neighbor + verified Google Places opening-hour penalties `OUTSIDE_HOURS`/`CLOSED_TODAY` + urgent closing bonus + 2-opt loop refinement).
3. **Authoritative Road Geometry:** Calls **Google Routes API v2** (`computeRoutes`, `DRIVE`, `TRAFFIC_AWARE`); falls back cleanly to **OSRM Route API** (`steps=true`), or unplotted `APPROXIMATE_FALLBACK` (explicitly emitting empty `path: []` so straight-line paths are never falsely drawn as real roads!).
4. **Visualization:** `RoutePolylinesOverlay.jsx` draws color-coded road polylines on the interactive Google Map alongside numbered stop markers and schedule-fit warnings (`Within Verified Hours`, `Tight Closing Window`, `Outside Opening Hours`, `Closed Today`, `Hours Unverified`).
