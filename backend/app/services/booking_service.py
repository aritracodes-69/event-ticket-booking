"""Booking and cancellation rules."""
from datetime import datetime, timezone

from app.errors import (
    BookingAlreadyCancelledError,
    BookingNotFoundError,
    EventAlreadyStartedError,
    EventNotFoundError,
    ForbiddenError,
    InsufficientSeatsError,
)
from app.repositories.booking_repository import CANCELLED, CONFIRMED, BookingRepository
from app.repositories.event_repository import EventRepository

# A booking is returned together with its (possibly missing) event for presentation.
BookingWithEvent = tuple[dict, dict | None]


class BookingService:
    def __init__(self, bookings: BookingRepository, events: EventRepository):
        self._bookings = bookings
        self._events = events

    async def book(self, user: dict, event_id: str, tickets: int) -> BookingWithEvent:
        now = datetime.now(timezone.utc)

        # One atomic operation checks seats + start time and decrements. If it succeeds
        # the seats are ours; if it fails nothing has changed.
        event = await self._events.reserve_seats(event_id, tickets, now)
        if event is None:
            await self._explain_failed_reservation(event_id, now)

        unit_price = event["price"]  # the price at the moment of booking
        doc = {
            "user_id": user["_id"],
            "event_id": event["_id"],
            "event_code": event["event_code"],  # snapshot, used if the event is deleted later
            "event_name": event["name"],
            "venue": event["venue"],
            "tickets": tickets,
            "price_per_ticket": unit_price,
            "total_price": round(unit_price * tickets, 2),
            "status": CONFIRMED,
            "booked_at": now,
        }
        try:
            booking = await self._bookings.insert(doc)
        except Exception:
            # No multi-document transactions on a standalone MongoDB, so compensate manually.
            await self._events.release_seats(event_id, tickets)
            raise
        return booking, event

    async def _explain_failed_reservation(self, event_id: str, now: datetime) -> None:
        event = await self._events.find_by_id(event_id)
        if event is None:
            raise EventNotFoundError()
        if event["date"] <= now:
            raise EventAlreadyStartedError()
        available = event["seats_available"]
        if available == 0:
            raise InsufficientSeatsError("This event is sold out")
        raise InsufficientSeatsError(f"Only {available} seat{'s' if available != 1 else ''} available")

    async def list_for_user(self, user: dict) -> list[BookingWithEvent]:
        bookings = await self._bookings.find_by_user(user["_id"])
        events = await self._events.find_many(list({b["event_id"] for b in bookings}))
        by_id = {event["_id"]: event for event in events}
        return [(booking, by_id.get(booking["event_id"])) for booking in bookings]

    async def cancel(self, user: dict, booking_id: str) -> BookingWithEvent:
        now = datetime.now(timezone.utc)

        booking = await self._bookings.find_by_id(booking_id)
        if booking is None:
            raise BookingNotFoundError()
        if booking["user_id"] != user["_id"]:
            raise ForbiddenError("You can only cancel your own bookings")
        if booking["status"] == CANCELLED:
            raise BookingAlreadyCancelledError()

        event = await self._events.find_by_id(str(booking["event_id"]))
        if event is not None and event["date"] <= now:
            raise EventAlreadyStartedError("Bookings cannot be cancelled after the event has started")

        cancelled = await self._bookings.mark_cancelled(booking_id, now)
        if cancelled is None:  # a concurrent request cancelled it first
            raise BookingAlreadyCancelledError()

        if event is not None:
            await self._events.release_seats(str(booking["event_id"]), booking["tickets"])
        return cancelled, event
