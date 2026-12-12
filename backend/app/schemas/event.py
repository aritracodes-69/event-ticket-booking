"""Request/response models for events."""
from datetime import datetime, timezone
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class Category(str, Enum):
    CONCERT = "concert"
    CONFERENCE = "conference"
    SPORTS = "sports"
    THEATRE = "theatre"


def to_utc(value: datetime) -> datetime:
    """Naive datetimes are assumed to be UTC; aware ones are converted to UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class _EventRules(BaseModel):
    """Normalisation shared by create and update so both behave identically."""

    model_config = ConfigDict(use_enum_values=True)

    @field_validator("event_code", "name", "venue", check_fields=False)
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @field_validator("event_code", check_fields=False)
    @classmethod
    def code_uppercase(cls, value: str) -> str:
        return value.upper()  # "con-1" and "CON-1" are the same code

    @field_validator("category", mode="before", check_fields=False)
    @classmethod
    def category_case_insensitive(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("date", check_fields=False)
    @classmethod
    def date_in_utc(cls, value: datetime) -> datetime:
        return to_utc(value)

    @field_validator("price", check_fields=False)
    @classmethod
    def price_two_decimals(cls, value: float) -> float:
        return round(value, 2)


class EventCreate(_EventRules):
    event_code: str = Field(min_length=1, max_length=30)
    name: str = Field(min_length=1, max_length=150)
    venue: str = Field(min_length=1, max_length=150)
    category: Category
    date: datetime
    price: float = Field(ge=0, allow_inf_nan=False)
    seats_available: int = Field(ge=0)


class EventUpdate(_EventRules):
    """Partial update of an event's details.

    Seats are deliberately not editable here: they change only through bookings,
    cancellations and the add-seats endpoint, so an edit can never clobber them.
    Omitted fields default to None and are dropped via `exclude_unset`; an explicit
    null is rejected by the declared (non-optional) types.
    """

    model_config = ConfigDict(extra="forbid")

    event_code: str = Field(default=None, min_length=1, max_length=30)
    name: str = Field(default=None, min_length=1, max_length=150)
    venue: str = Field(default=None, min_length=1, max_length=150)
    category: Category = None
    date: datetime = None
    price: float = Field(default=None, ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def at_least_one_field(self) -> "EventUpdate":
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update")
        return self


class EventFilters(BaseModel):
    """Query parameters for GET /api/events/search. All filters are optional and ANDed."""

    model_config = ConfigDict(extra="forbid", use_enum_values=True)

    name: str | None = None
    venue: str | None = None
    category: Category | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None  # inclusive; send a full timestamp, not just a date
    min_price: float | None = Field(default=None, ge=0)
    max_price: float | None = Field(default=None, ge=0)

    @field_validator("category", mode="before")
    @classmethod
    def category_case_insensitive(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("date_from", "date_to")
    @classmethod
    def dates_in_utc(cls, value: datetime | None) -> datetime | None:
        return to_utc(value) if value is not None else None

    @model_validator(mode="after")
    def ranges_are_ordered(self) -> "EventFilters":
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price must not exceed max_price")
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from must not be after date_to")
        return self


class EventOut(BaseModel):
    id: str
    event_code: str
    name: str
    venue: str
    category: Category
    date: datetime
    price: float
    seats_available: int

    @classmethod
    def from_doc(cls, doc: dict) -> "EventOut":
        return cls(
            id=str(doc["_id"]),
            event_code=doc["event_code"],
            name=doc["name"],
            venue=doc["venue"],
            category=doc["category"],
            date=doc["date"],
            price=doc["price"],
            seats_available=doc["seats_available"],
        )


class AddSeatsRequest(BaseModel):
    # strict: only real JSON integers ("10", 10.0 and true are rejected).
    # The upper bound keeps values sane and inside BSON's int64 range.
    seats: int = Field(strict=True, ge=1, le=1_000_000)
