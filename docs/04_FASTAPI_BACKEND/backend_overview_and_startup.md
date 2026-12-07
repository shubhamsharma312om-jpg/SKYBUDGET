# FastAPI Backend Overview & Application Startup

**Entry Point:** `SKYBUDGET/backend/app/main.py` (`app: FastAPI`)  
**Dependencies (`backend/requirements.txt`):** `fastapi==0.110.0`, `uvicorn[standard]==0.28.0`, `pydantic==2.6.4`, `httpx==0.27.0`, `python-dotenv==1.0.1`, `SQLAlchemy==2.0.36`, `PyMySQL==1.1.1`, `cryptography==44.0.0`, `alembic==1.14.0`, `certifi==2024.12.14`.

---

## 1. Initialization & Middleware (`backend/app/main.py`)

```python
app = FastAPI(
    title="SKYBUDGET FastAPI Backend",
    description="Intelligent Airfare Estimation & Event Travel Management API powered by CatBoost 7000 and TiDB Cloud",
    version="2.2.0",
)
```

### Registered Components at Startup
1. **CORS Middleware (`CORSMiddleware`):**  
   Configured from `get_allowed_origins()` (`CORS_ALLOWED_ORIGINS`, defaulting to `http://localhost:3000`, `http://127.0.0.1:3000`, `https://skybudget-frontend.onrender.com`), with `allow_credentials=False`, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, headers `Content-Type, Accept, Authorization`.
2. **Global Exception Handlers:**
   - `@app.exception_handler(HTTPException)` -> normalizes every error into `{"error": detail_str, "detail": exc.detail}`.
   - `@app.exception_handler(RequestValidationError)` -> transforms Pydantic schema errors into `HTTP 422` with human-readable semicolon-joined `"field -> path: message"` strings inside `"error"` plus structured list inside `"detail"`.
3. **Router Registration (11 Modular Routers):**
   `fare_router`, `database_router`, `passengers_router`, `events_router`, `budgets_router`, `expenses_router`, `notifications_router`, `settings_router`, `analytics_router`, `proposals_router`, `bookings_router`.

---

## 2. How FastAPI Starts & Connects in Runtime (`scripts/ensure-backend.mjs` & `server.ts`)

1. **Build/Dev Python Auto-Bootstrap (`ensure-backend.mjs` / `ensurePythonExecutable()`):**  
   Checks if `backend/.venv` or system Python can `import fastapi, uvicorn, sqlalchemy, pymysql, httpx`. If missing, creates `backend/.venv` cleanly, bootstraps `pip`, and installs `requirements.txt` into `backend/.pydeps` with `--no-compile --prefer-binary`.
2. **Process Supervision (`server.ts`):**
   - If `FASTAPI_BACKEND_URL` points to an external host, Node proxies directly to that service.
   - Otherwise, Node launches:
     ```bash
     python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --log-level info
     ```
   - Waits up to `20,000 ms` polling `GET http://127.0.0.1:8001/health` every `200 ms`, restarting Uvicorn automatically after `2,000 ms` on unexpected crashes.
3. **Root & Health Endpoints (`backend/app/main.py`):**
   - `GET /` -> returns `{"app": "SKYBUDGET FastAPI Backend", "backend_status": "ok", "model_provider": "CatBoost"}`.
   - `GET /health` -> lightweight probe `{"backend_status": "ok"}`.
   - `GET /api/health` -> detailed diagnostic telemetry (`status`, `connected`, `service`, `runtime="python-fastapi"`, `port`, UTC ISO `timestamp`).
   - `GET /api/dashboard/summary` -> aggregates CatBoost prediction history plus live TiDB `events`, `passengers`, `budgets`, `expenses`, and combined sorted recent activities (`[:12]`), gracefully returning `databaseConnected: false` if TiDB is unconfigured or fails a query.
