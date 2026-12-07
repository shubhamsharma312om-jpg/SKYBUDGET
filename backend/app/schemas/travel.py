"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from datetime import date, datetime
from decimal import Decimal
import re
from typing import Annotated, Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TravelType = Literal["INDIVIDUAL", "GROUP"]
BudgetType = Literal["INDIVIDUAL", "EVENT"]

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
_PHONE_CHARS_RE = re.compile(r"^[+\d\s().-]+$")

VALID_EVENT_STATUSES: dict[str, str] = {
    "planned": "Planned",
    "upcoming": "Planned",
    "confirmed": "Confirmed",
    "ongoing": "Ongoing",
    "completed": "Completed",
    "cancelled": "Cancelled",
}


def normalize_event_status(raw: str | None, fallback: str = "Planned") -> str:
    if raw is None or not str(raw).strip():
        return fallback
    canonical = VALID_EVENT_STATUSES.get(str(raw).strip().lower())
    if not canonical:
        raise ValueError(
            "Invalid event status. Allowed values: Planned, Confirmed, Ongoing, Completed, Cancelled."
        )
    return canonical


def _clean_optional_str(value: str | None, max_len: int | None = None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    if not stripped:
        return None
    return stripped[:max_len] if max_len else stripped


def _validate_email_optional(value: str | None) -> str | None:
    email = _clean_optional_str(value, 255)
    if not email:
        return None
    if not _EMAIL_RE.match(email):
        raise ValueError("Please provide a valid email address (e.g. name@example.com).")
    return email


def _validate_phone_optional(value: str | None) -> str | None:
    phone = _clean_optional_str(value, 30)
    if not phone:
        return None
    digits = re.sub(r"\D", "", phone)
    if not _PHONE_CHARS_RE.match(phone) or len(digits) < 7 or len(digits) > 15:
        raise ValueError("Phone number must contain 7 to 15 digits.")
    return phone


def _validate_dob_optional(dob: date | None) -> date | None:
    if dob is None:
        return None
    today = datetime.utcnow().date()
    if dob > today:
        raise ValueError("date_of_birth cannot be in the future.")
    if dob < date(1900, 1, 1):
        raise ValueError("date_of_birth must be on or after 1900-01-01.")
    return dob


class PassengerBase(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)
    gender: str | None = Field(default=None, max_length=30)
    date_of_birth: date | None = None
    preferred_airline: str | None = Field(default=None, max_length=80)
    preferred_class: str | None = Field(default=None, max_length=40)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("full_name is required.")
        return cleaned[:150]

    @field_validator("email", mode="before")
    @classmethod
    def validate_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_email_optional(str(v))

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_phone_optional(str(v))

    @field_validator("gender", "preferred_airline", "preferred_class", mode="before")
    @classmethod
    def normalize_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _clean_optional_str(str(v))

    @field_validator("date_of_birth", mode="before")
    @classmethod
    def empty_dob_to_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @field_validator("date_of_birth")
    @classmethod
    def check_dob(cls, v: date | None) -> date | None:
        return _validate_dob_optional(v)


class PassengerCreate(PassengerBase):
    pass


class PassengerUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)
    gender: str | None = Field(default=None, max_length=30)
    date_of_birth: date | None = None
    preferred_airline: str | None = Field(default=None, max_length=80)
    preferred_class: str | None = Field(default=None, max_length=40)

    @field_validator("full_name")
    @classmethod
    def validate_optional_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("full_name cannot be blank.")
        return cleaned[:150]

    @field_validator("email", mode="before")
    @classmethod
    def validate_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_email_optional(str(v))

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _validate_phone_optional(str(v))

    @field_validator("gender", "preferred_airline", "preferred_class", mode="before")
    @classmethod
    def normalize_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _clean_optional_str(str(v))

    @field_validator("date_of_birth", mode="before")
    @classmethod
    def empty_dob_to_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @field_validator("date_of_birth")
    @classmethod
    def check_dob(cls, v: date | None) -> date | None:
        return _validate_dob_optional(v)


class PassengerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="allow")

    id: int
    passenger_code: str
    full_name: str
    email: str | None = None
    phone: str | None = None
    gender: str | None = None
    date_of_birth: date | None = None
    preferred_airline: str | None = None
    preferred_class: str | None = None
    created_at: datetime
    updated_at: datetime


class EventBudgetPlanIn(BaseModel):
    budget_name: str | None = Field(default=None, max_length=200)
    allocated_amount: Decimal = Field(
        ..., gt=0, le=Decimal("999999999.99"), max_digits=12, decimal_places=2
    )
    currency: str = Field(default="INR", min_length=3, max_length=10)


class EventQuotationCreate(BaseModel):
    notes: str | None = Field(default=None, max_length=500)
    planner_metadata: dict[str, Any] | None = None


class EventCreate(BaseModel):
    event_name: str | None = Field(default=None, max_length=200)
    event_type: str | None = Field(default=None, max_length=60)
    travel_type: TravelType = "INDIVIDUAL"
    organizer_name: str | None = Field(default=None, max_length=150)
    source_city: str = Field(..., min_length=1, max_length=100)
    destination_city: str = Field(..., min_length=1, max_length=100)
    departure_date: date
    return_date: date | None = None
    passenger_count: int = Field(default=1, ge=1, le=500)
    description: str | None = None
    status: str = Field(default="Planned", min_length=1, max_length=40)

    # Workflow attachment fields
    passenger_id: int | None = None
    passenger: PassengerCreate | None = None
    passengers: list[PassengerCreate] = Field(default_factory=list)
    passenger_ids: list[int] = Field(default_factory=list)
    event_budget: EventBudgetPlanIn | None = None
    planner_metadata: dict[str, Any] | None = None
    generate_initial_quotation: bool = False

    @field_validator("source_city", "destination_city")
    @classmethod
    def strip_required_strings(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Required text field cannot be empty.")
        return cleaned[:100]

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str) -> str:
        return normalize_event_status(v, "Planned")

    @field_validator("event_name", "event_type", "organizer_name", "description", mode="before")
    @classmethod
    def normalize_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _clean_optional_str(str(v))

    @field_validator("return_date", mode="before")
    @classmethod
    def empty_return_to_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @model_validator(mode="after")
    def validate_dates_and_workflow(self) -> "EventCreate":
        if self.return_date is not None and self.return_date < self.departure_date:
            raise ValueError("return_date cannot be earlier than departure_date.")

        if not self.event_type:
            self.event_type = "Individual" if self.travel_type == "INDIVIDUAL" else "Corporate"

        if self.travel_type == "INDIVIDUAL":
            total_selected = (
                (1 if self.passenger_id is not None else 0)
                + (1 if self.passenger is not None else 0)
                + len(self.passenger_ids)
                + len(self.passengers)
            )
            if total_selected > 1:
                raise ValueError("An INDIVIDUAL event can only have one assigned passenger.")
            if not self.event_name:
                draft = self.passenger or (self.passengers[0] if self.passengers else None)
                if draft is not None:
                    self.event_name = (
                        f"{draft.full_name} — {self.source_city} to {self.destination_city}"
                    )[:200]
                else:
                    self.event_name = f"Individual Trip — {self.source_city} to {self.destination_city}"[:200]
            self.passenger_count = 1
        else:
            if not self.event_name:
                raise ValueError("event_name is required for GROUP travel.")
        return self


class EventUpdate(BaseModel):
    event_name: str | None = Field(default=None, min_length=1, max_length=200)
    event_type: str | None = Field(default=None, min_length=1, max_length=60)
    travel_type: TravelType | None = None
    organizer_name: str | None = Field(default=None, max_length=150)
    source_city: str | None = Field(default=None, min_length=1, max_length=100)
    destination_city: str | None = Field(default=None, min_length=1, max_length=100)
    departure_date: date | None = None
    return_date: date | None = None
    passenger_count: int | None = Field(default=None, ge=1, le=500)
    description: str | None = None
    status: str | None = Field(default=None, min_length=1, max_length=40)
    payment_status: Literal["Paid", "Not Paid", "Failed"] | None = None
    payment_method: str | None = Field(default=None, max_length=60)
    payment_notes: str | None = Field(default=None, max_length=500)

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return normalize_event_status(v)

    @field_validator("return_date", mode="before")
    @classmethod
    def empty_return_to_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @model_validator(mode="after")
    def validate_dates(self) -> "EventUpdate":
        if (
            self.departure_date is not None
            and self.return_date is not None
            and self.return_date < self.departure_date
        ):
            raise ValueError("return_date cannot be earlier than departure_date.")
        return self


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="allow")

    id: int
    event_code: str
    event_name: str
    event_type: str
    travel_type: str
    organizer_name: str | None = None
    source_city: str
    destination_city: str
    departure_date: date
    return_date: date | None = None
    passenger_count: int
    description: str | None = None
    status: str
    assigned_passengers_count: int = 0
    passengers: list[dict[str, Any]] = Field(default_factory=list)
    financial_summary: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class EventPassengerAssignRequest(BaseModel):
    passenger_id: int | None = None
    passenger_ids: list[int] = Field(default_factory=list)
    passenger: PassengerCreate | None = None

    @model_validator(mode="after")
    def ensure_payload_present(self) -> "EventPassengerAssignRequest":
        if self.passenger_id is None and not self.passenger_ids and self.passenger is None:
            raise ValueError("Provide passenger_id, passenger_ids, or a passenger payload.")
        return self


class BudgetCreate(BaseModel):
    budget_name: str = Field(..., min_length=2, max_length=200)
    budget_type: BudgetType
    event_id: int | None = None
    passenger_id: int | None = None
    allocated_amount: Decimal = Field(..., gt=0, le=Decimal("999999999.99"), max_digits=12, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=10)

    @field_validator("budget_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("budget_name must be at least 2 characters.")
        return cleaned[:200]

    @field_validator("currency")
    @classmethod
    def check_currency(cls, v: str) -> str:
        cleaned = (v or "INR").strip().upper()
        if cleaned != "INR":
            raise ValueError("SKYBUDGET budgets must use INR currency.")
        return cleaned

    @model_validator(mode="after")
    def validate_ownership(self) -> "BudgetCreate":
        if self.budget_type == "EVENT":
            if not self.event_id:
                raise ValueError("An existing event must be selected for an EVENT budget.")
            if self.passenger_id:
                raise ValueError("EVENT budgets cannot also specify passenger_id.")
        else:
            if not self.passenger_id:
                raise ValueError("An existing passenger must be selected for an INDIVIDUAL budget.")
            if self.event_id:
                raise ValueError("INDIVIDUAL budgets cannot also specify event_id.")
        return self


class BudgetUpdate(BaseModel):
    budget_name: str | None = Field(default=None, min_length=2, max_length=200)
    budget_type: BudgetType | None = None
    event_id: int | None = None
    passenger_id: int | None = None
    allocated_amount: (
        Annotated[
            Decimal,
            Field(gt=0, le=Decimal("999999999.99"), max_digits=12, decimal_places=2),
        ]
        | None
    ) = None
    currency: str | None = Field(default=None, min_length=3, max_length=10)

    @field_validator("budget_name")
    @classmethod
    def strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("budget_name must be at least 2 characters.")
        return cleaned[:200]

    @field_validator("currency")
    @classmethod
    def check_currency(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().upper()
        if cleaned != "INR":
            raise ValueError("SKYBUDGET budgets must use INR currency.")
        return cleaned


class BudgetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="allow")

    id: int
    budget_code: str
    budget_name: str
    budget_type: str
    event_id: int | None = None
    passenger_id: int | None = None
    allocated_amount: float
    currency: str
    created_at: datetime
    updated_at: datetime


class ExpenseCreate(BaseModel):
    budget_id: int | None = None
    event_id: int | None = None
    passenger_id: int | None = None
    category: str = Field(..., min_length=1, max_length=80)
    description: str = Field(..., min_length=2, max_length=500)
    amount: Decimal = Field(..., gt=0, le=Decimal("999999999.99"), max_digits=12, decimal_places=2)
    expense_date: date

    @field_validator("budget_id", "event_id", "passenger_id", mode="before")
    @classmethod
    def empty_id_to_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @field_validator("category")
    @classmethod
    def strip_cat(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("category is required.")
        return cleaned[:80]

    @field_validator("description")
    @classmethod
    def strip_desc(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("description must be at least 2 characters.")
        return cleaned[:500]

    @field_validator("expense_date")
    @classmethod
    def check_date_bounds(cls, v: date) -> date:
        if v < date(1900, 1, 1) or v > date(2100, 12, 31):
            raise ValueError("expense_date must be between 1900-01-01 and 2100-12-31.")
        return v


class ExpenseUpdate(BaseModel):
    budget_id: int | None = None
    event_id: int | None = None
    passenger_id: int | None = None
    category: str | None = Field(default=None, min_length=1, max_length=80)
    description: str | None = Field(default=None, min_length=2, max_length=500)
    amount: (
        Annotated[
            Decimal,
            Field(gt=0, le=Decimal("999999999.99"), max_digits=12, decimal_places=2),
        ]
        | None
    ) = None
    expense_date: date | None = None

    @field_validator("budget_id", "event_id", "passenger_id", mode="before")
    @classmethod
    def empty_id_to_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @field_validator("category")
    @classmethod
    def strip_cat(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("category is required.")
        return cleaned[:80]

    @field_validator("description")
    @classmethod
    def strip_desc(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("description must be at least 2 characters.")
        return cleaned[:500]

    @field_validator("expense_date")
    @classmethod
    def check_date_bounds(cls, v: date | None) -> date | None:
        if v is None:
            return None
        if v < date(1900, 1, 1) or v > date(2100, 12, 31):
            raise ValueError("expense_date must be between 1900-01-01 and 2100-12-31.")
        return v


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="allow")

    id: int
    expense_code: str
    budget_id: int | None = None
    event_id: int | None = None
    passenger_id: int | None = None
    category: str
    description: str
    amount: float
    expense_date: date
    created_at: datetime


ProposalTemplateKey = Literal["EXECUTIVE", "PREMIUM_TRAVEL", "VIBRANT_JOURNEY"]
ProposalStatusType = Literal[
    "Proposal Generated",
    "Awaiting Customer Confirmation",
    "Confirmed / Paid",
]


class EventProposalCreate(BaseModel):
    template_key: ProposalTemplateKey = "EXECUTIVE"
    customer_name: str = Field(..., min_length=1, max_length=150)
    customer_email: str | None = Field(default=None, max_length=255)
    customer_phone: str | None = Field(default=None, max_length=30)
    personal_message: str | None = Field(default=None, max_length=4000)
    valid_until: date | None = None
    terms_and_conditions: str | None = Field(default=None, max_length=6000)
    proposal_status: Literal["Proposal Generated", "Awaiting Customer Confirmation"] = (
        "Proposal Generated"
    )

    @field_validator("customer_name")
    @classmethod
    def clean_customer_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Customer name is required for proposal generation.")
        return cleaned[:150]

    @field_validator("customer_email")
    @classmethod
    def clean_customer_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            return None
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Enter a valid customer email address.")
        return cleaned[:255]

    @field_validator("valid_until", mode="before")
    @classmethod
    def empty_valid_until_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v


class EventProposalUpdate(BaseModel):
    proposal_status: ProposalStatusType | None = None
    template_key: ProposalTemplateKey | None = None
    customer_name: str | None = Field(default=None, min_length=1, max_length=150)
    customer_email: str | None = Field(default=None, max_length=255)
    customer_phone: str | None = Field(default=None, max_length=30)
    personal_message: str | None = Field(default=None, max_length=4000)
    valid_until: date | None = None
    terms_and_conditions: str | None = Field(default=None, max_length=6000)

    @field_validator("valid_until", mode="before")
    @classmethod
    def empty_valid_until_none(cls, v: Any) -> Any:
        if v == "":
            return None
        return v

    @field_validator("customer_email")
    @classmethod
    def clean_customer_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            return None
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Enter a valid customer email address.")
        return cleaned[:255]
