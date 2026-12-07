# Frontend–Backend Communication & Reverse Proxy Architecture

## How the Browser Talks to FastAPI

Every API call between React and Python is governed by **three cooperating layers**:
1. **`src/services/apiClient.js`** (Browser HTTP Client)
2. **`server.ts`** (Node.js / Express `/api` Reverse Proxy)
3. **`backend/app/main.py`** (FastAPI CORS + Exception Middleware)

---

## 1. Base URL Resolution in `src/services/apiClient.js`

When the React app initializes, `resolveApiBaseUrl()` inspects `import.meta.env.VITE_API_BASE_URL` and `import.meta.env.VITE_API_URL`:

```js
// Default: returns '' (empty string), meaning all requests use same-origin paths like /api/events
export const API_BASE_URL = resolveApiBaseUrl();
const DEFAULT_TIMEOUT_MS = 48000;
```

**Built-in Guardrails inside `resolveApiBaseUrl()`:**
- **ML Direct-Bypass Prevention:** If someone accidentally sets `VITE_API_BASE_URL` to `https://air-fare-predictor-catboost-7000.onrender.com`, the function explicitly discards it and returns `''` so browser traffic **always** passes through SKYBUDGET's FastAPI `/api/fare/*` proxy (preserving validation, cold-start handling, and TiDB prediction history).
- **Localhost Safety in Production:** If the browser is not on `localhost` / `127.0.0.1`, any accidental `localhost` target in `VITE_API_BASE_URL` is discarded back to `''`.
- **Trailing `/api` Stripping:** Prevents `/api/api/...` double prefixes (`raw.replace(/\/api$/i, '')`).

---

## 2. Express Reverse Proxy & Uvicorn Supervisor (`server.ts`)

In local development (`npm run dev`) and single-service production (`npm run build && npm start`):
1. Express listens on `process.env.PORT || 3000` (`0.0.0.0`).
2. It determines the Python FastAPI URL:
   - If `FASTAPI_BACKEND_URL` is a valid external `http://` or `https://` URL, Express proxies `/api/*` directly to that external URL (`shouldManageLocal = false`).
   - Otherwise, it targets `http://127.0.0.1:${FASTAPI_PORT || 8001}`, verifies Python dependencies via `ensurePythonExecutable()`, spawns `python -m uvicorn app.main:app --host 127.0.0.1 --port 8001`, waits up to `20s` for `GET /health`, and auto-restarts uvicorn after `2s` if a non-fatal exit occurs.
3. **Request Forwarding (`app.use('/api', ...)`):**
   - Captures raw body up to `256kb` (`express.raw({ type: () => true, limit: '256kb' })`).
   - Awaits in-progress FastAPI startup if booting.
   - Forwards HTTP method, `Accept`, `Content-Type`, query string (`req.originalUrl`), and body via `fetchWithTimeout(..., 52000)` (`UPSTREAM_TIMEOUT_MS = 52_000ms`).
   - Returns exact upstream status & body, or returns `504` on timeout / `503` if FastAPI cannot be reached.
4. **Frontend Serving:**
   - **Development:** Attaches Vite middleware (`createViteServer({ server: { middlewareMode: true }, appType: 'spa' })`).
   - **Production:** Serves static files from `dist/` and falls back all `GET` routes to `dist/index.html` for React Router history URLs.

---

## 3. Timeouts Hierarchy (Preventing Premature Aborts)

Because Render free-tier ML instances can take 30–45 seconds on cold start, timeouts increase cleanly from inner service to outer client:
- **FastAPI -> CatBoost Render API:** `45s` (`CATBOOST_HEALTH_TIMEOUT`, `CATBOOST_PREDICT_TIMEOUT` in `config.py`).
- **Browser `apiClient.js`:** `48s` (`DEFAULT_TIMEOUT_MS = 48000`; `/api/database/health` uses `12s`).
- **Express `/api` Proxy:** `52s` (`UPSTREAM_TIMEOUT_MS = 52000` in `server.ts`), guaranteeing FastAPI's structured `504` JSON message reaches the browser before the proxy drops the socket.

---

## 4. CORS & Error Normalization

- **Split-Deployment CORS (`backend/app/main.py`):** Reads `CORS_ALLOWED_ORIGINS` (defaults to `http://localhost:3000,http://127.0.0.1:3000,https://skybudget-frontend.onrender.com`), allowing methods `GET, POST, PUT, PATCH, DELETE, OPTIONS` and headers `Content-Type, Accept, Authorization`.
- **Uniform Error Parsing (`apiClient.js`):** Extracts `parsedBody.error`, string `parsedBody.detail`, Pydantic array `parsedBody.detail[].msg`, or `parsedBody.message`, throwing a typed `Error` with `.status` and `.payload` so every React page displays exact field validation diagnostics rather than generic `"Failed"`.
