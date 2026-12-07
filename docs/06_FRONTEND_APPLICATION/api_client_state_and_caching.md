# Frontend API Client, State Management & Caching Layer

## 1. Centralized HTTP Client (`src/services/apiClient.js`)

Every FastAPI call executes through `apiClient(endpoint, options)`:
- **Base URL:** `resolveApiBaseUrl()` resolves `''` (same-origin `/api/...`) unless split deployment `VITE_API_BASE_URL` / `VITE_API_URL` is configured (strictly blocking direct calls to Render ML hosts or remote `localhost` targets).
- **Timeouts:** Uses native `AbortController` defaulting to `48,000 ms` (`12,000 ms` on `/api/database/health`).
- **Headers:** `Accept: application/json`, `Content-Type: application/json`.
- **Error Unwrapping:** Extracts `error`, `detail` string/array, or `message` into rich `Error` instances carrying `.status` and `.payload`.

---

## 2. Stale-While-Revalidate Cache (`src/services/dataCacheService.js`)

SKYBUDGET avoids loading spinners on repeat navigation using an in-memory **SWR cache** with per-domain TTLs:

| Cache Domain | TTL Constant | Duration |
|---|---|---|
| `NOTIFICATIONS` | `CACHE_TTL.NOTIFICATIONS` | `30s` |
| `DB_HEALTH` | `CACHE_TTL.DB_HEALTH` | `30s` |
| `DASHBOARD_SUMMARY`, `BUDGETS`, `EXPENSES`, `FARE_HISTORY`, `BOOKINGS` | Various | `45s` |
| `EVENTS`, `ANALYTICS`, `REPORTS` | Various | `60s` |
| `PASSENGERS` | `CACHE_TTL.PASSENGERS` | `120s` (2 min) |
| `SETTINGS`, `MODEL_INFO` | Various | `300s` (5 min) |

**How `fetchWithCache(key, fetcher, opts)` behaves:**
1. If entry is fresh (`Date.now() < expiresAt`), returns immediately with `0` network calls.
2. If stale (`hasData && isStale`), returns stale data instantly so the UI paints immediately while triggering a background refresh (`onBackgroundUpdate`).
3. Deduplicates concurrent `inFlight` fetches for identical keys.
4. Persists per-page filter/tab selections in `uiStateStore` (`getUiState` / `setUiState`).
5. On mutations (`createEvent`, `createExpense`, `createBudget`, `createBooking`, `createEventProposal`), domain services call `invalidateCache([...])` on affected prefixes (`events:`, `budgets:`, `dashboard:`, `notifications:`, etc.) and emit `emitNotificationsUpdated()` so the top header bell refreshes immediately.

---

## 3. Session & Browser Storage Separation

| Storage Layer | Purpose | Compliance Guarantee |
|---|---|---|
| `window.sessionStorage` | Google Maps explicit key slot (`skybudget:maps-explicit-key-slot`), Places quota circuit breaker state (`skybudget:places-circuit-breaker-v1`) | Non-secret state only; cleared cleanly per browser session. |
| `window.localStorage` (`storageService.js`) | Non-authoritative local saved fare comparison/UI history (`STORAGE_KEYS`) | Never treated as source of truth for events, budgets, expenses, or bookings. |
| In-Memory Module Singletons | Transient Fare -> Planner (`predictionContext.js`) & Fare -> Booking (`bookingUtils.js`) handoff; Places/Routes/Wikimedia session caches | Places results are intentionally **never** persisted to TiDB to respect Google Places Terms. |
