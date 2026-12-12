"""Shared fixtures. Tests run against a real MongoDB database that is dropped around each test."""
import os
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from pymongo import AsyncMongoClient

from app.db import ensure_indexes, get_db
from app.main import create_app
from app.security import hash_password

TEST_MONGO_URI = os.getenv("TEST_MONGO_URI", "mongodb://localhost:27017")
TEST_DB_NAME = "ticketing_test"

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "adminpass123"


@pytest_asyncio.fixture
async def db():
    mongo = AsyncMongoClient(TEST_MONGO_URI, tz_aware=True)
    await mongo.drop_database(TEST_DB_NAME)
    database = mongo[TEST_DB_NAME]
    await ensure_indexes(database)
    yield database
    await mongo.drop_database(TEST_DB_NAME)
    await mongo.close()


@pytest_asyncio.fixture
async def client(db):
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        yield http


@pytest_asyncio.fixture
async def user_token(client) -> str:
    response = await client.post(
        "/api/auth/register",
        json={"name": "Alice", "email": "alice@example.com", "password": "password123"},
    )
    return response.json()["access_token"]


@pytest_asyncio.fixture
async def admin_token(client, db) -> str:
    await db.users.insert_one({
        "name": "Admin",
        "email": ADMIN_EMAIL,
        "password_hash": hash_password(ADMIN_PASSWORD),
        "role": "admin",
        "created_at": datetime.now(timezone.utc),
    })
    response = await client.post(
        "/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    )
    return response.json()["access_token"]


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---------- event helpers ----------

def future(days: float = 30) -> datetime:
    """A moment `days` from now (negative for the past)."""
    return datetime.now(timezone.utc) + timedelta(days=days)


def event_payload(**overrides) -> dict:
    """A valid POST /api/events body."""
    payload = {
        "event_code": "CON-001",
        "name": "Rock Night",
        "venue": "Wembley Arena",
        "category": "concert",
        "date": future().isoformat(),
        "price": 49.99,
        "seats_available": 100,
    }
    payload.update(overrides)
    return payload


async def seed_event(db, **overrides) -> dict:
    """Insert an event straight into the database (bypasses the API, so past dates are possible)."""
    doc = {
        "event_code": f"EVT-{uuid4().hex[:8].upper()}",
        "name": "Seeded Event",
        "venue": "Test Venue",
        "category": "concert",
        "date": future(),
        "price": 50.0,
        "seats_available": 100,
        "created_at": datetime.now(timezone.utc),
    }
    doc.update(overrides)
    await db.events.insert_one(doc)
    return doc
