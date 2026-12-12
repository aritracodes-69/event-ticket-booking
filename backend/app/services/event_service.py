"""Event business rules: unique codes, upcoming-only listings, partial updates."""
from datetime import datetime, timezone

from pymongo.errors import DuplicateKeyError

from app.errors import EventCodeAlreadyExistsError, EventNotFoundError
from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreate, EventFilters, EventUpdate


class EventService:
    def __init__(self, events: EventRepository):
        self._events = events

    async def create(self, data: EventCreate) -> dict:
        if await self._events.find_by_code(data.event_code):
            raise EventCodeAlreadyExistsError()
        doc = {**data.model_dump(), "created_at": datetime.now(timezone.utc)}
        try:
            return await self._events.insert(doc)
        except DuplicateKeyError:  # lost a race with a concurrent create
            raise EventCodeAlreadyExistsError()

    async def get(self, event_id: str) -> dict:
        event = await self._events.find_by_id(event_id)
        if event is None:
            raise EventNotFoundError()
        return event

    async def list_upcoming(self) -> list[dict]:
        return await self._events.find_upcoming(datetime.now(timezone.utc))

    async def search(self, filters: EventFilters) -> list[dict]:
        return await self._events.find_upcoming(datetime.now(timezone.utc), **filters.model_dump())

    async def update(self, event_id: str, data: EventUpdate) -> dict:
        await self.get(event_id)  # 404 before anything else
        fields = data.model_dump(exclude_unset=True)

        new_code = fields.get("event_code")
        if new_code:
            owner = await self._events.find_by_code(new_code)
            if owner is not None and str(owner["_id"]) != event_id:
                raise EventCodeAlreadyExistsError()

        try:
            updated = await self._events.update(event_id, fields)
        except DuplicateKeyError:
            raise EventCodeAlreadyExistsError()
        if updated is None:  # deleted between the check and the update
            raise EventNotFoundError()
        return updated

    async def delete(self, event_id: str) -> None:
        if not await self._events.delete(event_id):
            raise EventNotFoundError()
