# Deployment Architecture & Service Connectivity

Sources: `server.ts`, `scripts/ensure-backend.mjs`, `package.json`, `.env.example`, `backend/app/core/config.py`, and `src/services/apiClient.js`.

---

## 1. Separated Four-Service Production Architecture

SKYBUDGET runs as four cleanly decoupled runtime components:

1. **Frontend + Edge Proxy (`Node.js / Express`, `server.js` compiled from `server.ts`):**
   - Serves Vite-built `dist/` SPA static assets (with client-side `GET` SPA fallback to `dist/index.html`) on port `PORT` (default `3000`).
   - Proxies `/api/*` HTTP requests (preserving method, raw body `<= 256kb`, headers, query string) to FastAPI (`UPSTREAM_TIMEOUT_MS = 52000`).
2. **Backend API (`Python FastAPI + Uvicorn`):**
   - Can run **managed locally** as a supervised child process inside the same container (`127.0.0.1:8001` via `server.ts`, auto-restarted on exit), **or deployed independently** and referenced via `FASTAPI_BACKEND_URL`.
3. **Cloud Database (`TiDB Cloud Starter`):**
   - Managed serverless MySQL-compatible cluster at `TIDB_HOST` (`gateway01.ap-northeast-1.prod.aws.tidbcloud.com`) port `4000`, accessed exclusively by FastAPI over verified TLS (`ssl.CERT_REQUIRED`).
4. **ML Inference Microservice (`CatBoost 7000 API` on Render):**
   - Hosted separately at `CATBOOST_API_URL` (`https://air-fare-predictor-catboost-7000.onrender.com`), called exclusively server-side by FastAPI (`catboost_service.py`, `httpx` `45s` timeout).

*(Optionally, **Razorpay Orders/Verify API** integrates server-to-server from FastAPI if `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` are provided; otherwise Demo settlement mode activates safely.)*

---

## 2. Deployment Topologies Supported by Code

### Mode A: Unified Single-Service Container (e.g., Render Web Service / Cloud Run)
- `npm run build` executes: `node scripts/ensure-backend.mjs` -> `vite build` -> `esbuild server.ts --bundle --platform=node --format=esm --outfile=server.js --packages=external`.
- `npm start` executes `server.ts` / `server.js`, which serves `dist/` AND spawns local `uvicorn app.main:app --port 8001`.
- Same-origin `/api/*` requires zero cross-origin configuration (`VITE_API_BASE_URL=""`).

### Mode B: Split Frontend & Backend Hosting
- Frontend static build or Express host sets `VITE_API_BASE_URL` (pointing to standalone FastAPI origin) or Express proxy sets `FASTAPI_BACKEND_URL` (pointing Express `/api/*` proxy to remote FastAPI).
- Standalone FastAPI configures `CORS_ALLOWED_ORIGINS` containing exact frontend HTTPS origins (`https://skybudget-frontend.onrender.com`).

---

## 3. Common Connectivity Diagnostics & Meaning

| Symptom / HTTP Status | Source File | Root Cause & Verification |
|---|---|---|
| `503 Database credentials are not configured` | `session.py` / `GET /api/database/health` | `TIDB_PASSWORD` and `DATABASE_URL` are missing or placeholder strings. |
| `503 Unable to execute SELECT 1 against TiDB Cloud` | `session.py` | Network egress blocked, expired TiDB password, or missing CA bundle (`TIDB_SSL_CA` / `certifi`). |
| `504 CatBoost health/predict timed out` | `catboost_service.py` / `apiClient.js` | Render ML container waking from cold sleep (`> 45s`); retry request once warm. |
| `503 Unable to reach SKYBUDGET FastAPI backend` | `server.ts` (`/api` proxy) | Local uvicorn crashed or wrong `FASTAPI_BACKEND_URL`. |
| `gm_authFailure` in Map | `MultiCityJourneyMap.jsx` | Missing/invalid `VITE_GOOGLE_MAPS_API_KEY` or referrer restriction blocking domain. |
