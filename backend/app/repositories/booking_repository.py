"""Data access for bookings."""
from datetime import datetime

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

CONFIRMED = "confirmed"
CANCELLED = "cancelled"


class BookingRepository:
    def __init__(self, db: AsyncDatabase):
        self._bookings = db.bookings

    async def insert(self, doc: dict) -> dict:
        result = await self._bookings.insert_one(doc)
        return {**doc, "_id": result.inserted_id}

    async def find_by_id(self, booking_id: str) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        return await self._bookings.find_one({"_id": ObjectId(booking_id)})

    async def find_by_user(self, user_id: ObjectId) -> list[dict]:
        """A user's bookings, newest first."""
        cursor = self._bookings.find({"user_id": user_id}).sort([("booked_at", -1), ("_id", -1)])
        return await cursor.to_list()

    async def mark_cancelled(self, booking_id: str, now: datetime) -> dict | None:
        """Atomically flip confirmed -> cancelled. Returns None if it was not confirmed,
        so two simultaneous cancels can never both succeed (and never release seats twice)."""
        if not ObjectId.is_valid(booking_id):
            return None
        return await self._bookings.find_one_and_update(
            {"_id": ObjectId(booking_id), "status": CONFIRMED},
            {"$set": {"status": CANCELLED, "cancelled_at": now}},
            return_document=ReturnDocument.AFTER,
        )

    async def has_confirmed_for_event(self, event_id: str) -> bool:
        if not ObjectId.is_valid(event_id):
            return False
        found = await self._bookings.find_one(
            {"event_id": ObjectId(event_id), "status": CONFIRMED}, {"_id": 1}
        )
        return found is not None
