# Overall System Architecture

**Simple Explanation:**  
SKYBUDGET works like a four-part relay team:
1. The **React web interface** inside your browser handles user interaction, maps, charts, and PDF exports.
2. A lightweight **Express web server** serves the React app and forwards `/api/*` calls securely to Python.
3. The **Python FastAPI backend** enforces validation rules, calculates financial rollups, checks payment signatures, and acts as a secure gateway to both **TiDB Cloud** (the MySQL-compatible cloud database) and the **CatBoost Machine Learning microservice**.
4. For interactive travel mapping, the browser also queries **Google Maps / Places / Routes**, **OSRM**, and **Wikimedia Commons** directly using restricted public read-only keys or anonymous APIs, protected by client-side circuit breakers and session caches.

---

## Technical Four-Tier Distributed Topology

| Layer | Technology & Runtime | Primary Files | Responsibility |
|---|---|---|---|
| **Tier 1: Presentation & Client Intelligence** | React 19, Vite 8, Tailwind CSS v4, Lucide, Recharts, `@vis.gl/react-google-maps`, SheetJS (`xlsx`) | `src/core/*`, `src/modules/*`, `src/services/*`, `src/design-system/*` | Routing, design system, interactive forms, SWR cache (`dataCacheService.js`), geospatial UX, vector PDF 1.4 generation, client budget estimators |
| **Tier 2: Edge / Reverse Proxy Server** | Node.js, Express 4 (`server.ts` -> bundled `server.js`) | `server.ts`, `scripts/ensure-backend.mjs`, `vite.config.ts` | Serves Vite dev middleware or built `dist/` static assets, spawns/supervises local `uvicorn` worker on port `8001` (unless `FASTAPI_BACKEND_URL` is external), proxies `/api/*` (`52s` timeout) |
| **Tier 3: Application & Business Logic Backend** | Python 3, FastAPI `0.110.0`, Pydantic `2.6.4`, SQLAlchemy `2.0.36`, HTTPX `0.27.0` | `backend/app/main.py`, `backend/app/api/*`, `backend/app/services/*`, `backend/app/schemas/*` | Input validation, CRUD, atomic transactions, proposal snapshots, booking/Razorpay HMAC verification, notification rule engine, CatBoost proxy + price-tamper verification |
| **Tier 4A: Cloud Database** | **TiDB Cloud Starter** (MySQL-compatible, TLS `CERT_REQUIRED`, PyMySQL `1.1.1` + Alembic `1.14.0`) | `backend/app/db/session.py`, `backend/app/models/*`, `backend/alembic/versions/*` | Durable storage for all 10 tables (`passengers`, `events`, `event_passengers`, `budgets`, `expenses`, `notifications`, `app_settings`, `event_proposals`, `flight_bookings`, `booking_payments`) |
| **Tier 4B: ML Inference Microservice** | Externally deployed **CatBoost 7000 API** (Render.com) | Configured via `CATBOOST_API_URL` / `CATBOOST_ML_API_BASE_URL` | Exposes `/health`, `/model-info`, and `/predict` for the 10-feature domestic airfare regression model |
| **External Geo / Media APIs** | Google Maps JS, Places API (New), Routes API v2, OSRM, Wikimedia Commons | `src/modules/india-explorer/services/*` | Live attraction discovery, road polylines/matrices, CC-licensed landmark photos, with fallback protection |

---

## Architectural Guarantees Enforced by the Codebase

1. **Zero Secret Exposure to the Browser:** Database passwords (`TIDB_PASSWORD` / `DATABASE_URL`), Razorpay secrets (`RAZORPAY_KEY_SECRET`), and server-side ML proxy URLs (`CATBOOST_API_URL`) live exclusively in Node/Python environment variables. `src/services/apiClient.js` explicitly refuses to call `air-fare-predictor-catboost-7000.onrender.com` directly even if misconfigured in a `VITE_*` variable (`resolveApiBaseUrl()` checks hostname and resets to `''`).
2. **Same-Origin API Routing by Default:** By routing all operational calls to `/api/...` on Express (`port 3000`), single-container deployments avoid cross-origin CORS overhead completely, while split deployments remain supported through `VITE_API_BASE_URL` and `CORS_ALLOWED_ORIGINS`.
3. **Resilient Degradation Without Fake Data:** If TiDB is temporarily unconfigured, `backend/app/main.py` degrades `/api/dashboard/summary` honestly with `databaseConnected: false` instead of returning mock operational records; if CatBoost is waking up, `predictionService.js` shows a cold-start message rather than inventing ticket prices; if Google Places hits quota, `placesService.js` switches cleanly to cached session records or documented curated landmarks.
