"""Registration and login business logic."""
from datetime import datetime, timezone

from pymongo.errors import DuplicateKeyError

from app.config import Settings
from app.errors import EmailAlreadyRegisteredError, InvalidCredentialsError
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest
from app.security import create_access_token, hash_password, verify_password

DEFAULT_ROLE = "user"


class AuthService:
    def __init__(self, users: UserRepository, settings: Settings):
        self._users = users
        self._settings = settings

    async def register(self, data: RegisterRequest) -> dict:
        email = data.email.lower()
        if await self._users.find_by_email(email):
            raise EmailAlreadyRegisteredError()
        doc = {
            "name": data.name,
            "email": email,
            "password_hash": hash_password(data.password),
            "role": DEFAULT_ROLE,  # admins are never created through public registration
            "created_at": datetime.now(timezone.utc),
        }
        try:
            return await self._users.insert(doc)
        except DuplicateKeyError:  # lost a race with a concurrent registration
            raise EmailAlreadyRegisteredError()

    async def login(self, data: LoginRequest) -> dict:
        user = await self._users.find_by_email(data.email.lower())
        if user is None or not verify_password(data.password, user["password_hash"]):
            raise InvalidCredentialsError()
        return user

    def issue_token(self, user: dict) -> str:
        return create_access_token(str(user["_id"]), user["role"], self._settings)
