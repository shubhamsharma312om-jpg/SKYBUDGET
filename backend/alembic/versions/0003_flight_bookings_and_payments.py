"""Add non-destructive flight_bookings and booking_payments tables

Revision ID: 0003_flight_bookings_payments
Revises: 0002_notifications_settings
Create Date: 2026-12-05
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_flight_bookings_payments"
down_revision: Union[str, None] = "0002_notifications_settings"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    existing_tables = set(inspector.get_table_names())

    if "flight_bookings" not in existing_tables:
        op.create_table(
            "flight_bookings",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("booking_ref", sa.String(length=32), nullable=False),
            sa.Column("idempotency_key", sa.String(length=96), nullable=True),
            sa.Column(
                "booking_status",
                sa.String(length=32),
                server_default="Pending Payment",
                nullable=False,
            ),
            sa.Column(
                "payment_status",
                sa.String(length=32),
                server_default="Unpaid",
                nullable=False,
            ),
            sa.Column(
                "travel_type",
                sa.String(length=20),
                server_default="INDIVIDUAL",
                nullable=False,
            ),
            sa.Column("organizer_name", sa.String(length=150), nullable=True),
            sa.Column("organizer_email", sa.String(length=255), nullable=True),
            sa.Column("organizer_phone", sa.String(length=30), nullable=True),
            sa.Column("event_id", sa.BigInteger(), nullable=True),
            sa.Column("source_city", sa.String(length=100), nullable=False),
            sa.Column("destination_city", sa.String(length=100), nullable=False),
            sa.Column("departure_date", sa.Date(), nullable=False),
            sa.Column("return_date", sa.Date(), nullable=True),
            sa.Column("airline", sa.String(length=80), nullable=True),
            sa.Column("flight_number", sa.String(length=40), nullable=True),
            sa.Column("travel_class", sa.String(length=40), nullable=True),
            sa.Column("departure_time", sa.String(length=40), nullable=True),
            sa.Column("arrival_time", sa.String(length=40), nullable=True),
            sa.Column("stops", sa.String(length=40), nullable=True),
            sa.Column("duration_hours", sa.Numeric(precision=6, scale=2), nullable=True),
            sa.Column("ticket_count", sa.Integer(), server_default="1", nullable=False),
            sa.Column("seat_preferences_json", sa.Text(), nullable=True),
            sa.Column("passenger_details_json", sa.Text(), nullable=True),
            sa.Column(
                "predicted_fare_per_ticket", sa.Numeric(precision=12, scale=2), nullable=True
            ),
            sa.Column("unit_fare_inr", sa.Numeric(precision=12, scale=2), nullable=False),
            sa.Column(
                "fare_source_type",
                sa.String(length=32),
                server_default="CATBOOST_PREDICTED",
                nullable=False,
            ),
            sa.Column("base_fare_total_inr", sa.Numeric(precision=14, scale=2), nullable=False),
            sa.Column(
                "discount_type", sa.String(length=20), server_default="NONE", nullable=False
            ),
            sa.Column(
                "discount_scope",
                sa.String(length=20),
                server_default="PER_PASSENGER",
                nullable=False,
            ),
            sa.Column(
                "discount_input_value",
                sa.Numeric(precision=12, scale=2),
                server_default="0.00",
                nullable=False,
            ),
            sa.Column(
                "discount_amount_inr",
                sa.Numeric(precision=14, scale=2),
                server_default="0.00",
                nullable=False,
            ),
            sa.Column(
                "additional_charges_inr",
                sa.Numeric(precision=14, scale=2),
                server_default="0.00",
                nullable=False,
            ),
            sa.Column("additional_charges_note", sa.String(length=255), nullable=True),
            sa.Column("final_amount_inr", sa.Numeric(precision=14, scale=2), nullable=False),
            sa.Column("currency", sa.String(length=10), server_default="INR", nullable=False),
            sa.Column("payment_provider", sa.String(length=40), nullable=True),
            sa.Column("payment_order_ref", sa.String(length=100), nullable=True),
            sa.Column("payment_txn_ref", sa.String(length=100), nullable=True),
            sa.Column("payment_verified_at", sa.DateTime(), nullable=True),
            sa.Column("qr_payload_hash", sa.String(length=128), nullable=False),
            sa.Column("prediction_snapshot_json", sa.Text(), nullable=True),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(["event_id"], ["events.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("booking_ref", name="uq_flight_bookings_booking_ref"),
            sa.UniqueConstraint("idempotency_key", name="uq_flight_bookings_idempotency_key"),
        )
        op.create_index("ix_flight_bookings_status", "flight_bookings", ["booking_status"])
        op.create_index("ix_flight_bookings_payment_status", "flight_bookings", ["payment_status"])
        op.create_index("ix_flight_bookings_departure_date", "flight_bookings", ["departure_date"])
        op.create_index("ix_flight_bookings_created_at", "flight_bookings", ["created_at"])

    if "booking_payments" not in existing_tables:
        op.create_table(
            "booking_payments",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("booking_id", sa.BigInteger(), nullable=False),
            sa.Column("idempotency_key", sa.String(length=96), nullable=True),
            sa.Column("provider", sa.String(length=40), nullable=False),
            sa.Column("status", sa.String(length=32), nullable=False),
            sa.Column("amount_inr", sa.Numeric(precision=14, scale=2), nullable=False),
            sa.Column("currency", sa.String(length=10), server_default="INR", nullable=False),
            sa.Column("provider_order_id", sa.String(length=100), nullable=True),
            sa.Column("provider_payment_id", sa.String(length=100), nullable=True),
            sa.Column("failure_reason", sa.String(length=500), nullable=True),
            sa.Column("verification_metadata_json", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(["booking_id"], ["flight_bookings.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("idempotency_key", name="uq_booking_payments_idempotency_key"),
        )
        op.create_index("ix_booking_payments_booking_id", "booking_payments", ["booking_id"])
        op.create_index("ix_booking_payments_status", "booking_payments", ["status"])


def downgrade() -> None:
    pass
