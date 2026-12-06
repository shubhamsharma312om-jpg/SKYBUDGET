"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import (
    BigInteger,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class FlightBooking(Base):
    """Persisted flight booking record with seat preferences and verified pricing."""

    __tablename__ = "flight_bookings"
    __table_args__ = (
        Index("ix_flight_bookings_status", "booking_status"),
        Index("ix_flight_bookings_payment_status", "payment_status"),
        Index("ix_flight_bookings_departure_date", "departure_date"),
        Index("ix_flight_bookings_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    booking_ref: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    idempotency_key: Mapped[str | None] = mapped_column(String(96), nullable=True, unique=True)

    booking_status: Mapped[str] = mapped_column(
        String(32), nullable=False, server_default="Pending Payment"
    )
    payment_status: Mapped[str] = mapped_column(
        String(32), nullable=False, server_default="Unpaid"
    )
    travel_type: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="INDIVIDUAL"
    )

    organizer_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    organizer_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    organizer_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)

    event_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("events.id", ondelete="SET NULL"), nullable=True
    )

    source_city: Mapped[str] = mapped_column(String(100), nullable=False)
    destination_city: Mapped[str] = mapped_column(String(100), nullable=False)
    departure_date: Mapped[date] = mapped_column(Date, nullable=False)
    return_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    airline: Mapped[str | None] = mapped_column(String(80), nullable=True)
    flight_number: Mapped[str | None] = mapped_column(String(40), nullable=True)
    travel_class: Mapped[str | None] = mapped_column(String(40), nullable=True)
    departure_time: Mapped[str | None] = mapped_column(String(40), nullable=True)
    arrival_time: Mapped[str | None] = mapped_column(String(40), nullable=True)
    stops: Mapped[str | None] = mapped_column(String(40), nullable=True)
    duration_hours: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)

    ticket_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")
    seat_preferences_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    passenger_details_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    predicted_fare_per_ticket: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 2), nullable=True
    )
    unit_fare_inr: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    fare_source_type: Mapped[str] = mapped_column(
        String(32), nullable=False, server_default="CATBOOST_PREDICTED"
    )
    base_fare_total_inr: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    discount_type: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="NONE"
    )
    discount_scope: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="PER_PASSENGER"
    )
    discount_input_value: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, server_default="0.00"
    )
    discount_amount_inr: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    additional_charges_inr: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, server_default="0.00"
    )
    additional_charges_note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    final_amount_inr: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, server_default="INR")

    payment_provider: Mapped[str | None] = mapped_column(String(40), nullable=True)
    payment_order_ref: Mapped[str | None] = mapped_column(String(100), nullable=True)
    payment_txn_ref: Mapped[str | None] = mapped_column(String(100), nullable=True)
    payment_verified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    qr_payload_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    prediction_snapshot_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.current_timestamp()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp(),
    )

    payments: Mapped[list["BookingPayment"]] = relationship(
        "BookingPayment",
        back_populates="booking",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class BookingPayment(Base):
    """Server-verified payment attempt / order audit trail linked to a FlightBooking."""

    __tablename__ = "booking_payments"
    __table_args__ = (
        Index("ix_booking_payments_booking_id", "booking_id"),
        Index("ix_booking_payments_status", "status"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    booking_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("flight_bookings.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(96), nullable=True, unique=True)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    amount_inr: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, server_default="INR")
    provider_order_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    provider_payment_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    failure_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    verification_metadata_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.current_timestamp()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp(),
    )

    booking: Mapped[FlightBooking] = relationship("FlightBooking", back_populates="payments")
