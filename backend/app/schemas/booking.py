"""Request/response models for bookings."""
from datetime import datetime, timezone
from enum import Enum

from pydantic import BaseModel, Field


class BookingStatus(str, Enum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


class BookRequest(BaseModel):
    # strict: a whole number only. "2", 2.0, 1.5 and true are all rejected.
    tickets: int = Field(strict=True, ge=1, le=1_000_000)


class BookingOut(BaseModel):
    id: str
    user_id: str
    event_id: str
    event_code: str
    event_name: str
    venue: str
    event_date: datetime | None  # None if the event no longer exists
    tickets: int
    price_per_ticket: float
    total_price: float
    status: BookingStatus
    booked_at: datetime
    cancelled_at: datetime | None
    can_cancel: bool

    @classmethod
    def from_doc(cls, doc: dict, event: dict | None, now: datetime | None = None) -> "BookingOut":
        """Build the response. Live event data wins; the snapshot stored on the booking is the fallback."""
        now = now or datetime.now(timezone.utc)
        live = event or {}
        event_date = live.get("date")
        return cls(
            id=str(doc["_id"]),
            user_id=str(doc["user_id"]),
            event_id=str(doc["event_id"]),
            event_code=live.get("event_code", doc["event_code"]),
            event_name=live.get("name", doc["event_name"]),
            venue=live.get("venue", doc["venue"]),
            event_date=event_date,
            tickets=doc["tickets"],
            price_per_ticket=doc["price_per_ticket"],
            total_price=doc["total_price"],
            status=doc["status"],
            booked_at=doc["booked_at"],
            cancelled_at=doc.get("cancelled_at"),
            can_cancel=(
                doc["status"] == BookingStatus.CONFIRMED.value
                and event_date is not None
                and event_date > now
            ),
        )
