"""Data access for events. The only module that knows how events are stored or queried."""
import re
from datetime import datetime

from bson import ObjectId
from pymongo import ASCENDING, ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase


def _contains_ignore_case(text: str) -> dict:
    # re.escape makes user input a literal string, never a regex (no injection / crashes).
    return {"$regex": re.escape(text), "$options": "i"}


class EventRepository:
    def __init__(self, db: AsyncDatabase):
        self._events = db.events

    async def insert(self, doc: dict) -> dict:
        result = await self._events.insert_one(doc)
        return {**doc, "_id": result.inserted_id}

    async def find_by_id(self, event_id: str) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        return await self._events.find_one({"_id": ObjectId(event_id)})

    async def find_by_code(self, event_code: str) -> dict | None:
        return await self._events.find_one({"event_code": event_code})

    async def find_upcoming(
        self,
        now: datetime,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
    ) -> list[dict]:
        """Events that have not started yet, narrowed by any filters, soonest first."""
        date_filter: dict = {"$gt": now}
        if date_from is not None:
            date_filter["$gte"] = date_from
        if date_to is not None:
            date_filter["$lte"] = date_to
        query: dict = {"date": date_filter}

        if name:
            query["name"] = _contains_ignore_case(name)
        if venue:
            query["venue"] = _contains_ignore_case(venue)
        if category:
            query["category"] = category

        price_filter: dict = {}
        if min_price is not None:
            price_filter["$gte"] = min_price
        if max_price is not None:
            price_filter["$lte"] = max_price
        if price_filter:
            query["price"] = price_filter

        cursor = self._events.find(query).sort([("date", ASCENDING), ("name", ASCENDING)])
        return await cursor.to_list()

    async def update(self, event_id: str, fields: dict) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        return await self._events.find_one_and_update(
            {"_id": ObjectId(event_id)},
            {"$set": fields},
            return_document=ReturnDocument.AFTER,
        )

    async def delete(self, event_id: str) -> bool:
        if not ObjectId.is_valid(event_id):
            return False
        result = await self._events.delete_one({"_id": ObjectId(event_id)})
        return result.deleted_count == 1

    async def find_many(self, event_ids: list[ObjectId]) -> list[dict]:
        return await self._events.find({"_id": {"$in": event_ids}}).to_list()

    async def reserve_seats(self, event_id: str, tickets: int, now: datetime) -> dict | None:
        """Atomically take seats. The seat check, the not-started check and the decrement
        happen in ONE database operation, so two buyers can never take the same last seat.
        Returns the updated event, or None if the event is missing, started or lacks seats."""
        if not ObjectId.is_valid(event_id):
            return None
        return await self._events.find_one_and_update(
            {
                "_id": ObjectId(event_id),
                "date": {"$gt": now},
                "seats_available": {"$gte": tickets},
            },
            {"$inc": {"seats_available": -tickets}},
            return_document=ReturnDocument.AFTER,
        )

    async def release_seats(self, event_id: str, tickets: int) -> None:
        if ObjectId.is_valid(event_id):
            await self._events.update_one(
                {"_id": ObjectId(event_id)}, {"$inc": {"seats_available": tickets}}
            )

    async def add_seats(self, event_id: str, seats: int) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        return await self._events.find_one_and_update(
            {"_id": ObjectId(event_id)},
            {"$inc": {"seats_available": seats}},
            return_document=ReturnDocument.AFTER,
        )
