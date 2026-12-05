"""
@license
SPDX-License-Identifier: Apache-2.0
"""

from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

AirlineType = Literal[
    "SpiceJet",
    "AirAsia",
    "Vistara",
    "GO_FIRST",
    "Indigo",
    "Air_India",
]

CityType = Literal[
    "Delhi",
    "Mumbai",
    "Bangalore",
    "Kolkata",
    "Hyderabad",
    "Chennai",
]

TimeSlotType = Literal[
    "Early_Morning",
    "Morning",
    "Afternoon",
    "Evening",
    "Night",
    "Late_Night",
]

StopsType = Literal["zero", "one", "two_or_more"]

CabinClassType = Literal["Economy", "Business"]


class CatBoostFlightInput(BaseModel):
    """Exact 10-feature input contract required by the deployed CatBoost 7000 model."""

    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    airline: AirlineType
    flight: str = Field(..., min_length=1, max_length=32)
    source_city: CityType
    departure_time: TimeSlotType
    stops: StopsType
    arrival_time: TimeSlotType
    destination_city: CityType
    class_type: CabinClassType = Field(..., alias="class")
    duration: float = Field(..., gt=0.0, le=48.0)
    days_left: int = Field(..., ge=1, le=49)

    @model_validator(mode="after")
    def validate_flight_and_route(self) -> "CatBoostFlightInput":
        self.flight = self.flight.strip()
        if not self.flight:
            raise ValueError("Flight number is required and cannot be blank.")
        if self.source_city == self.destination_city:
            raise ValueError("Source city and destination city must be different.")
        return self
