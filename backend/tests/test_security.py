from datetime import datetime, timedelta, timezone

import jwt
import pytest

from app.config import Settings
from app.security import create_access_token, decode_access_token, hash_password, verify_password

SETTINGS = Settings(jwt_secret="test-secret-that-is-comfortably-over-32-bytes")


def test_hash_is_not_plaintext_and_verifies():
    hashed = hash_password("password123")
    assert hashed != "password123"
    assert verify_password("password123", hashed)


def test_wrong_password_does_not_verify():
    assert not verify_password("wrong-pass", hash_password("password123"))


def test_token_round_trip_keeps_subject_and_role():
    token = create_access_token("user-id", "admin", SETTINGS)
    payload = decode_access_token(token, SETTINGS)
    assert payload["sub"] == "user-id"
    assert payload["role"] == "admin"


def test_token_signed_with_other_secret_is_rejected():
    token = create_access_token("user-id", "user", Settings(jwt_secret="another-secret-that-is-comfortably-over-32-bytes"))
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(token, SETTINGS)


def test_expired_token_is_rejected():
    expired = jwt.encode(
        {"sub": "user-id", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        SETTINGS.jwt_secret,
        algorithm=SETTINGS.jwt_algorithm,
    )
    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(expired, SETTINGS)
