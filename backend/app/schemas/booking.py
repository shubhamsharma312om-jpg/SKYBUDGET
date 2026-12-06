"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date, datetime
from decimal import Decimal
import re
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TravelType = Literal["INDIVIDUAL", "GROUP"]
FareSourceType = Literal["CATBOOST_PREDICTED", "USER_ENTERED"]
DiscountType = Literal["NONE", "PERCENTAGE", "FIXED_INR"]
DiscountScope = Literal["PER_PASSENGER", "ENTIRE_GROUP"]
BookingStatus = Literal[
    "Draft",
    "Pending Payment",
    "Payment Failed",
    "Confirmed",
    "Cancelled",
]

_SEAT_CODE_RE = re.compile(r"^([1-9][0-9]?)[A-F]$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _clean_opt(val: Any) -> str | None:
    if val is None:
        return None
    s = str(val).strip()
    return s if s else None


class BookingPassengerItem(BaseModel):
    passenger_id: int | None = None
    full_name: str = Field(..., min_length=1, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)
    gender: str | None = Field(default=None, max_length=30)
    seat_preference: str | None = Field(default=None, max_length=10)

    @field_validator("full_name")
    @classmethod
    def normalize_name(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Passenger full name cannot be empty.")
        return s

    @field_validator("email", "phone", "gender", "seat_preference", mode="before")
    @classmethod
    def strip_optional(cls, v: Any) -> str | None:
        return _clean_opt(v)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str | None) -> str | None:
        if v is not None and not _EMAIL_RE.match(v):
            raise ValueError(f"Invalid passenger email: {v}")
        return v


class BookingCreate(BaseModel):
    idempotency_key: str | None = Field(default=None, max_length=96)
    save_as_draft: bool = False
    travel_type: TravelType = "INDIVIDUAL"

    organizer_name: str | None = Field(default=None, max_length=150)
    organizer_email: str | None = Field(default=None, max_length=255)
    organizer_phone: str | None = Field(default=None, max_length=30)
    event_id: int | None = None

    source_city: str = Field(..., min_length=1, max_length=100)
    destination_city: str = Field(..., min_length=1, max_length=100)
    departure_date: date
    return_date: date | None = None

    airline: str | None = Field(default=None, max_length=80)
    flight_number: str | None = Field(default=None, max_length=40)
    travel_class: str | None = Field(default=None, max_length=40)
    departure_time: str | None = Field(default=None, max_length=40)
    arrival_time: str | None = Field(default=None, max_length=40)
    stops: str | None = Field(default=None, max_length=40)
    duration_hours: Decimal | None = Field(default=None, ge=Decimal("0"), le=Decimal("200"))

    ticket_count: int = Field(default=1, ge=1, le=500)
    seat_preferences: list[str] = Field(default_factory=list)
    passenger_details: list[BookingPassengerItem] = Field(default_factory=list)

    predicted_fare_per_ticket: Decimal | None = Field(
        default=None, gt=Decimal("0"), le=Decimal("2500000")
    )
    unit_fare_inr: Decimal = Field(..., gt=Decimal("0"), le=Decimal("2500000"))
    fare_source_type: FareSourceType = "CATBOOST_PREDICTED"

    discount_type: DiscountType = "NONE"
    discount_scope: DiscountScope = "PER_PASSENGER"
    discount_input_value: Decimal = Field(
        default=Decimal("0.00"), ge=Decimal("0"), le=Decimal("99999999")
    )
    additional_charges_inr: Decimal = Field(
        default=Decimal("0.00"), ge=Decimal("0"), le=Decimal("99999999")
    )
    additional_charges_note: str | None = Field(default=None, max_length=255)

    payment_method: str | None = Field(default=None, max_length=60)
    demo_payment_status: Literal["Paid", "Not Paid", "Failed"] = "Not Paid"
    booking_source: Literal["DIRECT_BOOKING", "EVENT_PLANNER"] = "DIRECT_BOOKING"
    event_name: str | None = Field(default=None, max_length=200)
    receipt_meta: dict[str, Any] | None = None

    prediction_snapshot: dict[str, Any] | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator(
        "idempotency_key",
        "organizer_name",
        "organizer_email",
        "organizer_phone",
        "airline",
        "flight_number",
        "travel_class",
        "departure_time",
        "arrival_time",
        "stops",
        "additional_charges_note",
        "payment_method",
        "event_name",
        "notes",
        mode="before",
    )
    @classmethod
    def clean_optional_fields(cls, v: Any) -> str | None:
        return _clean_opt(v)

    @field_validator("source_city", "destination_city")
    @classmethod
    def clean_cities(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("City name cannot be empty.")
        return s

    @field_validator("organizer_email")
    @classmethod
    def validate_organizer_email(cls, v: str | None) -> str | None:
        if v is not None and not _EMAIL_RE.match(v):
            raise ValueError("Please enter a valid organizer / contact email address.")
        return v

    @field_validator("seat_preferences")
    @classmethod
    def normalize_seat_preferences(cls, seats: list[str]) -> list[str]:
        normalized: list[str] = []
        seen: set[str] = set()
        for raw in seats or []:
            code = str(raw or "").strip().upper()
            if not code:
                continue
            if not _SEAT_CODE_RE.match(code):
                raise ValueError(f"Invalid seat preference format: '{raw}'. Expected format like 3A.")
            if code in seen:
                raise ValueError(f"Duplicate seat preference '{code}' is not allowed.")
            seen.add(code)
            normalized.append(code)
        return normalized

    @model_validator(mode="after")
    def validate_cross_fields(self) -> "BookingCreate":
        if self.source_city.lower() == self.destination_city.lower():
            raise ValueError("Source city and destination city must be different.")
        if self.return_date is not None and self.return_date < self.departure_date:
            raise ValueError("Return date cannot be earlier than departure date.")
        if len(self.seat_preferences) > self.ticket_count:
            raise ValueError(
                f"Selected seat preferences ({len(self.seat_preferences)}) cannot exceed ticket count ({self.ticket_count})."
            )
        if not self.save_as_draft:
            lead_name = (
                self.organizer_name
                or (self.passenger_details[0].full_name if self.passenger_details else None)
            )
            if not lead_name:
                raise ValueError(
                    "Organizer / Lead Contact Name (or at least one passenger name) is required."
                )
        return self


class BookingUpdate(BaseModel):
    booking_status: Literal["Draft", "Pending Payment", "Payment Failed", "Confirmed", "Cancelled"] | None = None
    demo_payment_status: Literal["Paid", "Not Paid", "Failed"] | None = None
    payment_method: str | None = Field(default=None, max_length=60)
    organizer_name: str | None = Field(default=None, max_length=150)
    organizer_email: str | None = Field(default=None, max_length=255)
    organizer_phone: str | None = Field(default=None, max_length=30)
    seat_preferences: list[str] | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator(
        "organizer_name",
        "organizer_email",
        "organizer_phone",
        "payment_method",
        "notes",
        mode="before",
    )
    @classmethod
    def clean_opt(cls, v: Any) -> str | None:
        return _clean_opt(v)


class PaymentInitiateRequest(BaseModel):
    idempotency_key: str | None = Field(default=None, max_length=96)
    preferred_method: str | None = Field(default=None, max_length=40)

    @field_validator("idempotency_key", "preferred_method", mode="before")
    @classmethod
    def strip_strings(cls, v: Any) -> str | None:
        return _clean_opt(v)


class PaymentVerifyRequest(BaseModel):
    provider_order_id: str = Field(..., min_length=1, max_length=100)
    provider_payment_id: str = Field(..., min_length=1, max_length=100)
    provider_signature: str = Field(..., min_length=1, max_length=255)


class BookingPaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_id: int
    provider: str
    status: str
    amount_inr: float
    currency: str
    provider_order_id: str | None = None
    provider_payment_id: str | None = None
    failure_reason: str | None = None
    created_at: datetime
    updated_at: datetime
