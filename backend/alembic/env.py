"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from logging.config import fileConfig
from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import get_tidb_settings
from app.db.base import Base
from app.db.session import (
    build_sqlalchemy_url,
    build_ssl_connect_args,
    ensure_database_exists,
)
from app.models import (  # noqa: F401
    AppSetting,
    BookingPayment,
    Budget,
    Event,
    EventPassenger,
    Expense,
    FlightBooking,
    Notification,
    Passenger,
)

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    settings = get_tidb_settings()
    url = build_sqlalchemy_url(settings, include_database=True)
    context.configure(
        url=url.render_as_string(hide_password=False),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    settings = get_tidb_settings()
    ensure_database_exists(settings)

    connectable = create_engine(
        build_sqlalchemy_url(settings, include_database=True),
        connect_args=build_ssl_connect_args(settings),
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
