"""MongoDB connection handling. The client is created lazily so tests can swap the database."""
from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from app.config import get_settings

_client: AsyncMongoClient | None = None


def _get_client() -> AsyncMongoClient:
    global _client
    if _client is None:
        _client = AsyncMongoClient(get_settings().mongo_uri, tz_aware=True)
    return _client


def get_db() -> AsyncDatabase:
    """FastAPI dependency returning the application database (overridden in tests)."""
    return _get_client()[get_settings().mongo_db]


async def close_client() -> None:
    global _client
    if _client is not None:
        await _client.close()
        _client = None


async def ensure_indexes(db: AsyncDatabase) -> None:
    """Create indexes that enforce business rules at the database level."""
    await db.users.create_index("email", unique=True)
    await db.events.create_index("event_code", unique=True)
    await db.events.create_index("date")
    await db.bookings.create_index([("user_id", 1), ("booked_at", -1)])
    await db.bookings.create_index([("event_id", 1), ("status", 1)])
