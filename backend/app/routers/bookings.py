"""Booking endpoints. All require a valid token."""
from fastapi import APIRouter, Depends, status

from app.dependencies import get_booking_service, get_current_user
from app.schemas.booking import BookingOut, BookRequest
from app.services.booking_service import BookingService

router = APIRouter(tags=["bookings"], dependencies=[Depends(get_current_user)])


@router.post(
    "/api/events/{event_id}/book", response_model=BookingOut, status_code=status.HTTP_201_CREATED
)
async def book_event(
    event_id: str,
    body: BookRequest,
    user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    booking, event = await service.book(user, event_id, body.tickets)
    return BookingOut.from_doc(booking, event)


@router.get("/api/bookings/me", response_model=list[BookingOut])
async def my_bookings(
    user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    return [BookingOut.from_doc(b, e) for b, e in await service.list_for_user(user)]


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingOut)
async def cancel_booking(
    booking_id: str,
    user: dict = Depends(get_current_user),
    service: BookingService = Depends(get_booking_service),
):
    booking, event = await service.cancel(user, booking_id)
    return BookingOut.from_doc(booking, event)
