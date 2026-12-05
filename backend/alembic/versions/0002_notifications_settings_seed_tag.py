"""Add notifications, app_settings, and seed_tag columns matching live TiDB schema

Revision ID: 0002_notifications_settings
Revises: 0001_initial_skybudget_schema
Create Date: 2026-12-04
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_notifications_settings"
down_revision: Union[str, None] = "0001_initial_skybudget_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    existing_tables = set(inspector.get_table_names())

    for tbl in ("passengers", "events", "budgets", "expenses"):
        if tbl in existing_tables:
            cols = {c["name"] for c in inspector.get_columns(tbl)}
            if "seed_tag" not in cols:
                op.add_column(tbl, sa.Column("seed_tag", sa.String(length=64), nullable=True))
            indexes = {ix["name"] for ix in inspector.get_indexes(tbl)}
            idx_name = f"ix_{tbl}_seed_tag"
            if idx_name not in indexes:
                op.create_index(idx_name, tbl, ["seed_tag"], unique=False)

    if "notifications" not in existing_tables:
        op.create_table(
            "notifications",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("notification_code", sa.String(length=24), nullable=False),
            sa.Column("category", sa.String(length=40), nullable=False),
            sa.Column("severity", sa.String(length=20), server_default="info", nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("entity_type", sa.String(length=40), nullable=True),
            sa.Column("entity_id", sa.BigInteger(), nullable=True),
            sa.Column("dedupe_key", sa.String(length=160), nullable=True),
            sa.Column("is_read", sa.Boolean(), server_default=sa.text("0"), nullable=False),
            sa.Column("is_deleted", sa.Boolean(), server_default=sa.text("0"), nullable=False),
            sa.Column("read_at", sa.DateTime(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("notification_code", name="uq_notifications_notification_code"),
            sa.UniqueConstraint("dedupe_key", name="uq_notifications_dedupe_key"),
        )
        op.create_index(
            "ix_notifications_deleted_read_created",
            "notifications",
            ["is_deleted", "is_read", "created_at"],
            unique=False,
        )
        op.create_index(
            "ix_notifications_category_deleted",
            "notifications",
            ["category", "is_deleted"],
            unique=False,
        )

    if "app_settings" not in existing_tables:
        op.create_table(
            "app_settings",
            sa.Column("setting_key", sa.String(length=64), nullable=False),
            sa.Column("settings_json", sa.Text(), nullable=False),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.PrimaryKeyConstraint("setting_key"),
        )


def downgrade() -> None:
    pass
