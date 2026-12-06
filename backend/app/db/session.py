"""
@license
SPDX-License-Identifier: Apache-2.0
"""

import ssl
from typing import Generator
from fastapi import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, URL
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import TiDBSettings, get_tidb_settings

_engine: Engine | None = None
_engine_key: str = ""
_session_factory: sessionmaker[Session] | None = None
_ssl_context_cache: dict[str, ssl.SSLContext] = {}


def build_sqlalchemy_url(settings: TiDBSettings, include_database: bool = True) -> URL:
    return URL.create(
        drivername="mysql+pymysql",
        username=settings.user,
        password=settings.password,
        host=settings.host,
        port=settings.port,
        database=settings.database if include_database else None,
        query={"charset": "utf8mb4"},
    )


def build_ssl_connect_args(settings: TiDBSettings) -> dict:
    ca_key = settings.ssl_ca or "__default__"
    ctx = _ssl_context_cache.get(ca_key)
    if ctx is None:
        if settings.ssl_ca:
            ctx = ssl.create_default_context(cafile=settings.ssl_ca)
        else:
            ctx = ssl.create_default_context()
        ctx.check_hostname = True
        ctx.verify_mode = ssl.CERT_REQUIRED
        _ssl_context_cache[ca_key] = ctx
    return {"ssl": ctx}


def ensure_database_exists(settings: TiDBSettings | None = None) -> None:
    cfg = settings or get_tidb_settings()
    if not cfg.is_configured:
        raise RuntimeError("Database credentials (DATABASE_URL or TIDB_PASSWORD) are not configured.")

    bootstrap_engine = create_engine(
        build_sqlalchemy_url(cfg, include_database=False),
        connect_args=build_ssl_connect_args(cfg),
        pool_pre_ping=True,
    )
    try:
        with bootstrap_engine.connect() as conn:
            conn.execute(
                text(
                    f"CREATE DATABASE IF NOT EXISTS `{cfg.database}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
            )
            conn.commit()
    finally:
        bootstrap_engine.dispose()


def get_engine() -> Engine | None:
    global _engine, _engine_key, _session_factory
    cfg = get_tidb_settings()
    if not cfg.is_configured:
        return None

    next_key = f"{cfg.host}:{cfg.port}:{cfg.user}:{cfg.database}:{cfg.ssl_ca}"
    if _engine is None or _engine_key != next_key:
        if _engine is not None:
            _engine.dispose()
        _engine = create_engine(
            build_sqlalchemy_url(cfg, include_database=True),
            connect_args=build_ssl_connect_args(cfg),
            pool_pre_ping=True,
            pool_recycle=280,
            pool_size=10,
            max_overflow=15,
            pool_timeout=30,
        )
        _engine_key = next_key
        _session_factory = sessionmaker(autocommit=False, autoflush=False, bind=_engine)

    return _engine


def get_session_factory() -> sessionmaker[Session] | None:
    get_engine()
    return _session_factory


def get_db() -> Generator[Session, None, None]:
    factory = get_session_factory()
    if factory is None:
        raise HTTPException(
            status_code=503,
            detail="TiDB database credentials are not configured in backend environment variables.",
        )

    db = factory()
    try:
        yield db
    finally:
        db.close()


def check_database_health() -> tuple[int, dict]:
    try:
        cfg = get_tidb_settings()
    except ValueError as exc:
        return 500, {
            "status": "error",
            "connected": False,
            "database": None,
            "error": str(exc),
        }

    if not cfg.is_configured:
        return 503, {
            "status": "unconfigured",
            "connected": False,
            "database": cfg.database,
            "host": cfg.host,
            "port": cfg.port,
            "tls_verified": bool(cfg.ssl_ca),
            "error": "Database credentials are not configured in backend environment variables.",
        }

    engine = get_engine()
    if engine is None:
        return 503, {
            "status": "unavailable",
            "connected": False,
            "database": cfg.database,
            "error": "Database engine is not initialized.",
        }

    try:
        with engine.connect() as conn:
            result = conn.execute(text("SELECT 1")).scalar()
            if result != 1:
                return 503, {
                    "status": "unavailable",
                    "connected": False,
                    "database": cfg.database,
                    "error": "SELECT 1 health query returned an unexpected result.",
                }
        return 200, {
            "status": "connected",
            "connected": True,
            "database": cfg.database,
            "host": cfg.host,
            "port": cfg.port,
            "tls_verified": True,
        }
    except SQLAlchemyError:
        return 503, {
            "status": "unavailable",
            "connected": False,
            "database": cfg.database,
            "host": cfg.host,
            "port": cfg.port,
            "tls_verified": bool(cfg.ssl_ca),
            "error": "Unable to execute SELECT 1 against TiDB Cloud.",
        }
