"""Event endpoints. Every route needs a valid token; writes additionally need the admin role."""
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.dependencies import get_current_user, get_event_service, require_admin
from app.schemas.event import AddSeatsRequest, EventCreate, EventFilters, EventOut, EventUpdate
from app.services.event_service import EventService

router = APIRouter(
    prefix="/api/events", tags=["events"], dependencies=[Depends(get_current_user)]
)


@router.post(
    "",
    response_model=EventOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
async def create_event(body: EventCreate, service: EventService = Depends(get_event_service)):
    return EventOut.from_doc(await service.create(body))


@router.get("", response_model=list[EventOut])
async def list_events(service: EventService = Depends(get_event_service)):
    return [EventOut.from_doc(doc) for doc in await service.list_upcoming()]


# Must be declared before "/{event_id}" or "search" would be captured as an id.
@router.get("/search", response_model=list[EventOut])
async def search_events(
    filters: Annotated[EventFilters, Query()],
    service: EventService = Depends(get_event_service),
):
    return [EventOut.from_doc(doc) for doc in await service.search(filters)]


@router.get("/{event_id}", response_model=EventOut)
async def get_event(event_id: str, service: EventService = Depends(get_event_service)):
    return EventOut.from_doc(await service.get(event_id))


@router.put("/{event_id}", response_model=EventOut, dependencies=[Depends(require_admin)])
async def update_event(
    event_id: str, body: EventUpdate, service: EventService = Depends(get_event_service)
):
    return EventOut.from_doc(await service.update(event_id, body))


@router.delete(
    "/{event_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)]
)
async def delete_event(event_id: str, service: EventService = Depends(get_event_service)):
    await service.delete(event_id)


@router.post(
    "/{event_id}/add-seats", response_model=EventOut, dependencies=[Depends(require_admin)]
)
async def add_seats(
    event_id: str, body: AddSeatsRequest, service: EventService = Depends(get_event_service)
):
    return EventOut.from_doc(await service.add_seats(event_id, body.seats))
