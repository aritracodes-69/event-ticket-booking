from datetime import datetime, timedelta, timezone

import jwt

from app.config import get_settings
from tests.conftest import auth_header

REGISTER = "/api/auth/register"
LOGIN = "/api/auth/login"
ME = "/api/auth/me"
VALID_USER = {"name": "Bob", "email": "bob@example.com", "password": "password123"}


# ---------- registration ----------

async def test_register_returns_token_and_user(client):
    response = await client.post(REGISTER, json=VALID_USER)

    assert response.status_code == 201
    body = response.json()
    assert body["access_token"]
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "bob@example.com"
    assert body["user"]["role"] == "user"
    assert "password" not in body["user"] and "password_hash" not in body["user"]


async def test_register_stores_hashed_password(client, db):
    await client.post(REGISTER, json=VALID_USER)

    stored = await db.users.find_one({"email": "bob@example.com"})
    assert stored["password_hash"] != "password123"


async def test_register_normalises_email_to_lowercase(client):
    response = await client.post(REGISTER, json={**VALID_USER, "email": "Bob@Example.COM"})
    assert response.json()["user"]["email"] == "bob@example.com"


async def test_register_rejects_duplicate_email_case_insensitively(client):
    await client.post(REGISTER, json=VALID_USER)
    response = await client.post(REGISTER, json={**VALID_USER, "email": "BOB@example.com"})

    assert response.status_code == 409
    assert response.json()["detail"] == "An account with this email already exists"


async def test_register_cannot_self_assign_admin_role(client):
    response = await client.post(REGISTER, json={**VALID_USER, "role": "admin"})
    assert response.json()["user"]["role"] == "user"


async def test_register_rejects_invalid_email(client):
    response = await client.post(REGISTER, json={**VALID_USER, "email": "not-an-email"})
    assert response.status_code == 422


async def test_register_rejects_short_password(client):
    response = await client.post(REGISTER, json={**VALID_USER, "password": "short"})
    assert response.status_code == 422


async def test_register_rejects_blank_name(client):
    response = await client.post(REGISTER, json={**VALID_USER, "name": "   "})
    assert response.status_code == 422


# ---------- login ----------

async def test_login_with_valid_credentials_returns_token(client):
    await client.post(REGISTER, json=VALID_USER)

    response = await client.post(LOGIN, json={"email": "bob@example.com", "password": "password123"})

    assert response.status_code == 200
    assert response.json()["access_token"]
    assert response.json()["user"]["name"] == "Bob"


async def test_login_with_wrong_password_is_rejected(client):
    await client.post(REGISTER, json=VALID_USER)

    response = await client.post(LOGIN, json={"email": "bob@example.com", "password": "wrong-pass"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


async def test_login_with_unknown_email_gives_same_error(client):
    response = await client.post(LOGIN, json={"email": "ghost@example.com", "password": "password123"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


async def test_admin_login_returns_admin_role(client, admin_token):
    response = await client.get(ME, headers=auth_header(admin_token))
    assert response.json()["role"] == "admin"


# ---------- protected route (/me) ----------

async def test_me_without_token_is_unauthorised(client):
    response = await client.get(ME)
    assert response.status_code == 401


async def test_me_with_garbage_token_is_unauthorised(client):
    response = await client.get(ME, headers=auth_header("not.a.jwt"))
    assert response.status_code == 401


async def test_me_with_expired_token_is_unauthorised(client, db):
    await client.post(REGISTER, json=VALID_USER)
    user = await db.users.find_one({"email": "bob@example.com"})
    settings = get_settings()
    expired = jwt.encode(
        {"sub": str(user["_id"]), "role": "user",
         "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )

    response = await client.get(ME, headers=auth_header(expired))
    assert response.status_code == 401


async def test_me_with_valid_token_returns_current_user(client, user_token):
    response = await client.get(ME, headers=auth_header(user_token))

    assert response.status_code == 200
    assert response.json()["email"] == "alice@example.com"
