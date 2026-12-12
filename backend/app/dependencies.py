"""FastAPI dependency wiring: builds services and resolves the current user."""
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.asynchronous.database import AsyncDatabase

from app.config import Settings, get_settings
from app.db import get_db
from app.errors import ForbiddenError, NotAuthenticatedError
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.repositories.user_repository import UserRepository
from app.security import decode_access_token
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.event_service import EventService

_bearer = HTTPBearer(auto_error=False)


def get_user_repository(db: AsyncDatabase = Depends(get_db)) -> UserRepository:
    return UserRepository(db)


def get_auth_service(
    users: UserRepository = Depends(get_user_repository),
    settings: Settings = Depends(get_settings),
) -> AuthService:
    return AuthService(users, settings)


def get_event_service(db: AsyncDatabase = Depends(get_db)) -> EventService:
    return EventService(EventRepository(db), BookingRepository(db))


def get_booking_service(db: AsyncDatabase = Depends(get_db)) -> BookingService:
    return BookingService(BookingRepository(db), EventRepository(db))


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    users: UserRepository = Depends(get_user_repository),
    settings: Settings = Depends(get_settings),
) -> dict:
    if credentials is None:
        raise NotAuthenticatedError()
    try:
        payload = decode_access_token(credentials.credentials, settings)
    except jwt.PyJWTError:
        raise NotAuthenticatedError("Invalid or expired token")
    user = await users.find_by_id(payload.get("sub", ""))
    if user is None:
        raise NotAuthenticatedError()
    return user


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "admin":
        raise ForbiddenError()
    return user
