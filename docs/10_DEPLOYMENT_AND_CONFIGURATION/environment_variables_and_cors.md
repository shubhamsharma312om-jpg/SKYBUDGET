# Environment Variables, Secrets Hygiene & CORS Configuration

Sources: `SKYBUDGET/.env.example`, `.gitignore`, `backend/app/core/config.py`, `src/services/apiClient.js`, and `src/modules/india-explorer/services/mapsKeyConfig.js`.

> **Security Notice:** Never commit real credentials or print `.env` / `.env.local` contents. All examples below use safe `<SECRET>` placeholders.

---

## 1. Frontend Build-Time Environment Variables (`VITE_*`)

Vite embeds `VITE_*` variables into the client bundle—only public/browser-restricted configuration belongs here:

| Variable | Example / Format | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `""` *(or `https://api.example.com`)* | Optional external FastAPI URL for split deployments; leave empty for same-origin `/api` proxy (`apiClient.js` ignores direct CatBoost hosts). |
| `VITE_API_URL` | `""` | Secondary fallback alias read after `VITE_API_BASE_URL`. |
| `VITE_GOOGLE_MAPS_API_KEY` | `<RESTRICTED_PUBLIC_BROWSER_KEY>` | Primary Google Maps Platform key (HTTP-referrer restricted) for Maps JS, Places API (New), and Routes v2. |
| `VITE_GOOGLE_MAPS_API_KEY_BACKUP` | `<RESTRICTED_BACKUP_KEY>` | Optional explicit backup key slot configurable via `VITE_GOOGLE_MAPS_ACTIVE_KEY_SLOT` (never auto-rotated). |
| `VITE_GOOGLE_MAPS_ACTIVE_KEY_SLOT` | `"primary"` or `"backup"` | Optional default slot selection. |

*(Strictly stored inside `.env.local`, which is confirmed Git-ignored.)*

---

## 2. Server-Side Node & FastAPI Environment Variables

Never prefix these with `VITE_`:

| Variable | Used By | Purpose / Safe Placeholder |
|---|---|---|
| `PORT` | `server.ts` | Public HTTP port (default `3000`). |
| `FASTAPI_BACKEND_URL` | `server.ts` | Empty `""` for local managed Uvicorn (`127.0.0.1:8001`), or `https://<fastapi-host>` for split hosting. |
| `FASTAPI_PORT` | `server.ts`, `main.py` | Local Uvicorn listen port (`8001`; rejects `8000` & `3000` collisions inside `resolveFastApiPort`). |
| `CORS_ALLOWED_ORIGINS` | `config.py`, `main.py` | Comma-separated origins (default `http://localhost:3000,http://127.0.0.1:3000,https://skybudget-frontend.onrender.com`). |
| `CATBOOST_API_URL` / `CATBOOST_ML_API_BASE_URL` | `config.py` | Upstream CatBoost Render base URL (`https://air-fare-predictor-catboost-7000.onrender.com`). |
| `CATBOOST_HEALTH_TIMEOUT`, `CATBOOST_PREDICT_TIMEOUT` | `config.py` | Float seconds (default `"45"`). |
| `DATABASE_URL` | `config.py` | Optional full `mysql+pymysql://...` DSN (parsed safely via SQLAlchemy `make_url`; ignored if placeholder `<...>`). |
| `TIDB_HOST` | `config.py` | TiDB hostname (default `gateway01.ap-northeast-1.prod.aws.tidbcloud.com`). |
| `TIDB_PORT` | `config.py` | TiDB port (default `4000`). |
| `TIDB_USER` | `config.py` | TiDB username (e.g., `<TIDB_USER>`). |
| `TIDB_PASSWORD` | `config.py` | `<SECRET>` — TiDB Serverless password. |
| `TIDB_DATABASE` | `config.py` | Target schema (`"skybudget"`, `sys` strictly blocked). |
| `TIDB_SSL_CA` | `config.py` | Optional PEM path; auto-falls back to OS CAs or Python `certifi.where()`. |
| `PAYMENT_PROVIDER` | `config.py` | Optional `"razorpay"` for live checkout; omitted = Demonstration Payment mode. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | `config.py`, `booking_service.py` | `<SECRET>` — Server Razorpay Basic Auth & HMAC-SHA256 verification secret. |
| `MERCHANT_UPI_ID` / `SKYBUDGET_MERCHANT_UPI_ID` | `config.py` | Optional UPI handle surfaced in payment config metadata. |
| `DISABLE_HMR` | `vite.config.ts` | `"true"` disables Vite file watching/HMR cleanly when needed. |
