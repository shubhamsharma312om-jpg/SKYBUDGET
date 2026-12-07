# Database Overview & TiDB Cloud Connection Architecture

## 1. Database Engine: TiDB Cloud Starter (MySQL-Compatible)

**Simple Explanation:**  
SKYBUDGET stores all permanent operational records—passengers, events, budgets, expenses, proposals, flight bookings, payments, notifications, and application settings—in **TiDB Cloud**, a distributed cloud database that speaks standard MySQL 8 protocol over encrypted SSL connections.

**Technical Explanation:**  
- **Driver & ORM:** `SQLAlchemy 2.0.36` paired with `PyMySQL 1.1.1` (`mysql+pymysql`) and `cryptography 44.0.0` (`backend/requirements.txt`).
- **Schema Migration Tool:** `Alembic 1.14.0` (`backend/alembic/versions/` revisions `0001`, `0002`, `0003`).
- **Source of Schema Truth:** `backend/app/models/travel.py`, `backend/app/models/booking.py`, and Alembic migration scripts `0001`–`0003`.

---

## 2. Configuration Resolution (`backend/app/core/config.py`)

`get_tidb_settings()` resolves database configuration safely without exposing credentials:

| Parameter | Resolution Order | Default / Example |
|---|---|---|
| `DATABASE_URL` | Full SQLAlchemy/MySQL URL parsed via `make_url()` (ignored if placeholder syntax `<...>` or empty) | `""` |
| `TIDB_HOST` | `parsed.host` or `os.getenv("TIDB_HOST")` | `"gateway01.ap-northeast-1.prod.aws.tidbcloud.com"` |
| `TIDB_PORT` | `parsed.port` or `os.getenv("TIDB_PORT")` | `4000` |
| `TIDB_USER` | `parsed.username` or `os.getenv("TIDB_USER")` | `"28qmMR2pjQHMZdo.root"` |
| `TIDB_PASSWORD` | `os.getenv("TIDB_PASSWORD")` (overrides placeholder URL password) or `parsed.password` | `<SECRET>` (Required for `is_configured == True`) |
| `TIDB_DATABASE` | `parsed.database` or `os.getenv("TIDB_DATABASE")` | `"skybudget"` |
| `TIDB_SSL_CA` | URL `?ssl_ca=` -> `os.getenv("TIDB_SSL_CA")` -> OS CA paths -> `certifi.where()` | Verified CA bundle path |

**Security Guards in `config.py`:**
- `_is_placeholder()` rejects empty strings, `<PLACEHOLDER>`, `YOUR_...`, `CHANGE_ME`, `REPLACE_ME`, or `EXAMPLE` values.
- Database identifier validation rejects `database.lower() == "sys"` and verifies `^[A-Za-z][A-Za-z0-9_]{0,63}$` before building any connection string or `CREATE DATABASE IF NOT EXISTS` DDL.

---

## 3. Connection String, TLS/SSL Verification & Pooling (`backend/app/db/session.py`)

- **URL Construction (`build_sqlalchemy_url`):**
  ```python
  URL.create(
      drivername="mysql+pymysql",
      username=settings.user,
      password=settings.password,
      host=settings.host,
      port=settings.port,
      database=settings.database if include_database else None,
      query={"charset": "utf8mb4"},
  )
  ```
- **Mandatory TLS Verification (`build_ssl_connect_args`):**  
  Creates and caches a verified Python `ssl.SSLContext` with:
  - `ctx.check_hostname = True`
  - `ctx.verify_mode = ssl.CERT_REQUIRED`
  - Custom `cafile=settings.ssl_ca` when present (falling back cleanly to `/etc/ssl/certs/ca-certificates.crt`, `/etc/pki/tls/certs/ca-bundle.crt`, `/etc/ssl/cert.pem`, or `certifi.where()`).
- **Singleton Engine & Connection Pool (`get_engine`):**  
  Keyed by `f"{host}:{port}:{user}:{database}:{ssl_ca}"`:
  - `pool_pre_ping=True` (detects stale serverless sockets before executing SQL)
  - `pool_recycle=280` (recycles pooled connections every 280s, safely under TiDB idle timeouts)
  - `pool_size=10`, `max_overflow=15` (up to 25 concurrent DB connections)
  - `pool_timeout=30` seconds
  - `sessionmaker(autocommit=False, autoflush=False, bind=_engine)`

---

## 4. Session Dependency Lifecycle & Error Handling

1. **Per-Request FastAPI Injection (`get_db`):**  
   Calls `get_session_factory()`. If TiDB credentials are not configured (`factory is None`), FastAPI immediately raises **`HTTP 503`** (`"TiDB database credentials are not configured in backend environment variables."`). Otherwise, it yields a `Session` and guarantees `db.close()` in a `finally:` block.
2. **Transaction Boundaries:** Services call `db.flush()` (e.g., to obtain auto-increment `id` for code generation like `EVT0001`, `P0001`, `SKY-BK-00001`), finalize code columns, then `db.commit()`, rolling back via `db.rollback()` inside `except` blocks on `IntegrityError` (`HTTP 409`) or `SQLAlchemyError` (`HTTP 503`).
3. **Database Health Probe (`check_database_health`):** Used by `GET /api/database/health` to execute `SELECT 1` and return structured JSON containing `status`, `connected`, `database`, `host`, `port`, and `tls_verified` (`HTTP 200` if connected, `503` if unconfigured/unreachable).
4. **Defensive Non-Destructive Table Bootstrap (`ensure_booking_tables_exist`, `ensure_proposal_tables_exist`):** Uses SQLAlchemy `Table.create(bind=bind, checkfirst=True)` once per process for `flight_bookings`, `booking_payments`, and `event_proposals` if run before manual Alembic execution.
