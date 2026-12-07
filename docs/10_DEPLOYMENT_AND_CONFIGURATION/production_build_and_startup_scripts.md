# Build Pipeline, Startup Scripts & Alembic Database Migrations

Sources: `SKYBUDGET/package.json`, `scripts/ensure-backend.mjs`, `server.ts`, `vite.config.ts`, `backend/alembic.ini`, and `backend/alembic/versions/*`.

---

## 1. NPM Scripts (`package.json`)

| Script | Command | Execution Details |
|---|---|---|
| `npm run dev` | `tsx server.ts` | Starts Express proxy (`:3000`) with Vite SPA dev middleware AND spawns local Python Uvicorn (`:8001`). |
| `npm run build` | `node scripts/ensure-backend.mjs && vite build && esbuild server.ts --bundle --platform=node --format=esm --outfile=server.js --packages=external` | Verifies/bootstraps Python FastAPI `.venv`/`.pydeps`, compiles optimized React production bundle into `dist/`, copies `src/assets` -> `dist/src/assets`, and bundles `server.ts` -> `server.js`. |
| `npm start` | `node server.ts` *(production runs `node server.js`)* | Runs Express serving `dist/` static assets alongside `/api/*` FastAPI proxy. |
| `npm run lint` | `tsc --noEmit` | Runs TypeScript checks cleanly against TS server/config files & JS check rules (`0` errors). |
| `npm run clean` | `rm -rf dist server.js` | Removes build outputs cleanly. |

---

## 2. Automated Python Backend Bootstrap (`scripts/ensure-backend.mjs`)

To make SKYBUDGET portable on Node+Python PaaS environments:
1. Checks `backend/.venv/Scripts/python.exe` (Windows) or `backend/.venv/bin/python` (POSIX) for `import fastapi, uvicorn, sqlalchemy, pymysql, httpx`.
2. Falls back to checking system `python`/`python3`.
3. If missing, creates `backend/.venv` automatically (even downloading `get-pip.py` if venv lacks pip) and installs `backend/requirements.txt` into `backend/.pydeps` (`PYTHONPATH` injected cleanly in `server.ts`).

---

## 3. Alembic Database Migrations (`backend/alembic/`)

Database schema evolution is tracked linearly through 3 Alembic revisions:

1. **`0001_initial_skybudget_schema.py` (`revises: None`):**  
   Creates initial 5 tables (`passengers`, `events`, `event_passengers`, `budgets`, `expenses`), constraints, and FK indexes.
2. **`0002_notifications_settings_seed_tag.py` (`revises: 0001_initial_skybudget_schema`):**  
   Idempotently adds `seed_tag` columns & indexes to `passengers`, `events`, `budgets`, `expenses`, and creates `notifications` + `app_settings`.
3. **`0003_flight_bookings_and_payments.py` (`revises: 0002_notifications_settings`):**  
   Non-destructively creates `flight_bookings` and `booking_payments` (`event_proposals` in `models/travel.py` is also auto-ensured non-destructively via `ensure_proposal_tables_exist()` using `checkfirst=True`).
