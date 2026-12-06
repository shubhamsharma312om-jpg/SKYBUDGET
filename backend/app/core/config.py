"""
@license
SPDX-License-Identifier: Apache-2.0
"""

import os
import re
from dataclasses import dataclass
from dotenv import load_dotenv
from sqlalchemy.engine import make_url

load_dotenv()

DEFAULT_CATBOOST_API_BASE_URL = "https://air-fare-predictor-catboost-7000.onrender.com"
DEFAULT_TIDB_HOST = "gateway01.ap-northeast-1.prod.aws.tidbcloud.com"
DEFAULT_TIDB_PORT = 4000
DEFAULT_TIDB_USER = "28qmMR2pjQHMZdo.root"
DEFAULT_TIDB_DATABASE = "skybudget"

_DB_IDENTIFIER_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]{0,63}$")


def get_catboost_base_url() -> str:
    raw = (
        os.getenv("CATBOOST_API_URL")
        or os.getenv("CATBOOST_ML_API_BASE_URL")
        or DEFAULT_CATBOOST_API_BASE_URL
    ).strip()
    return (raw or DEFAULT_CATBOOST_API_BASE_URL).rstrip("/")


def get_allowed_origins() -> list[str]:
    raw = os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,https://skybudget-frontend.onrender.com",
    )
    origins = [
        origin.strip() if origin.strip() == "*" else origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip()
    ]
    return origins or [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://skybudget-frontend.onrender.com",
    ]


UPSTREAM_HEALTH_TIMEOUT_SECONDS = float(os.getenv("CATBOOST_HEALTH_TIMEOUT", "45"))
UPSTREAM_PREDICT_TIMEOUT_SECONDS = float(os.getenv("CATBOOST_PREDICT_TIMEOUT", "45"))


def _resolve_ca_bundle() -> str | None:
    custom = os.getenv("TIDB_SSL_CA", "").strip()
    if custom and os.path.exists(custom):
        return custom
    for candidate in (
        "/etc/ssl/certs/ca-certificates.crt",
        "/etc/pki/tls/certs/ca-bundle.crt",
        "/etc/ssl/cert.pem",
    ):
        if os.path.exists(candidate):
            return candidate
    try:
        import certifi  # type: ignore

        ca_path = certifi.where()
        if ca_path and os.path.exists(ca_path):
            return ca_path
    except ImportError:
        pass
    return None


@dataclass(frozen=True)
class TiDBSettings:
    host: str
    port: int
    user: str
    password: str
    database: str
    ssl_ca: str | None
    database_url_raw: str | None = None

    @property
    def is_configured(self) -> bool:
        return bool(self.host and self.user and self.password and self.database)


def _is_placeholder(val: str | None) -> bool:
    if not val:
        return True
    s = val.strip()
    if not s:
        return True
    upper = s.upper()
    if s.startswith("<") or s.endswith(">"):
        return True
    if any(token in upper for token in ("YOUR_", "PASSWORD", " placeholder", "CHANGE_ME", "REPLACE_ME", "EXAMPLE")):
        return True
    return False


def get_tidb_settings() -> TiDBSettings:
    database_url = (os.getenv("DATABASE_URL") or "").strip()
    env_password = (os.getenv("TIDB_PASSWORD") or "").strip()
    ssl_ca = _resolve_ca_bundle()

    if database_url and not _is_placeholder(database_url):
        parsed = make_url(database_url)
        host = (parsed.host or os.getenv("TIDB_HOST") or DEFAULT_TIDB_HOST).strip()
        port = int(parsed.port or os.getenv("TIDB_PORT") or DEFAULT_TIDB_PORT)
        user = (parsed.username or os.getenv("TIDB_USER") or DEFAULT_TIDB_USER).strip()
        url_pw = (parsed.password or "").strip()
        if env_password and not _is_placeholder(env_password) and (_is_placeholder(url_pw) or url_pw != env_password):
            password = env_password
        else:
            password = "" if _is_placeholder(url_pw) else url_pw
        database = (parsed.database or os.getenv("TIDB_DATABASE") or DEFAULT_TIDB_DATABASE).strip()

        ssl_ca_query = parsed.query.get("ssl_ca") if hasattr(parsed.query, "get") else None
        if isinstance(ssl_ca_query, str) and ssl_ca_query.strip() and os.path.exists(ssl_ca_query.strip()):
            ssl_ca = ssl_ca_query.strip()
    else:
        host = (os.getenv("TIDB_HOST") or DEFAULT_TIDB_HOST).strip()
        port_raw = (os.getenv("TIDB_PORT") or str(DEFAULT_TIDB_PORT)).strip()
        try:
            port = int(port_raw)
        except ValueError:
            port = DEFAULT_TIDB_PORT

        user = (os.getenv("TIDB_USER") or DEFAULT_TIDB_USER).strip()
        password = "" if _is_placeholder(env_password) else env_password
        database = (os.getenv("TIDB_DATABASE") or DEFAULT_TIDB_DATABASE).strip()

    if database.lower() == "sys":
        raise ValueError("The 'sys' system database must not be used for SKYBUDGET application data.")
    if not _DB_IDENTIFIER_RE.match(database):
        raise ValueError("Invalid database identifier configured.")

    return TiDBSettings(
        host=host,
        port=port,
        user=user,
        password=password,
        database=database,
        ssl_ca=ssl_ca,
        database_url_raw=database_url or None,
    )


@dataclass(frozen=True)
class PaymentGatewaySettings:
    provider: str | None
    razorpay_key_id: str | None
    razorpay_key_secret: str | None
    merchant_upi_id: str | None = None

    @property
    def is_razorpay_configured(self) -> bool:
        return bool(self.razorpay_key_id and self.razorpay_key_secret)

    @property
    def is_configured(self) -> bool:
        if self.provider == "razorpay":
            return self.is_razorpay_configured
        return self.is_razorpay_configured


def get_payment_gateway_settings() -> PaymentGatewaySettings:
    raw_provider = (os.getenv("PAYMENT_PROVIDER") or "").strip().lower()
    provider = None if _is_placeholder(raw_provider) else raw_provider

    raw_rzp_id = (os.getenv("RAZORPAY_KEY_ID") or "").strip()
    raw_rzp_secret = (os.getenv("RAZORPAY_KEY_SECRET") or "").strip()
    raw_upi = (os.getenv("MERCHANT_UPI_ID") or os.getenv("SKYBUDGET_MERCHANT_UPI_ID") or "").strip()

    rzp_id = None if _is_placeholder(raw_rzp_id) else raw_rzp_id
    rzp_secret = None if _is_placeholder(raw_rzp_secret) else raw_rzp_secret
    merchant_upi_id = None if _is_placeholder(raw_upi) else raw_upi

    if not provider and rzp_id and rzp_secret:
        provider = "razorpay"

    return PaymentGatewaySettings(
        provider=provider,
        razorpay_key_id=rzp_id,
        razorpay_key_secret=rzp_secret,
        merchant_upi_id=merchant_upi_id,
    )

