import asyncio

import pytest

from tests.conftest import auth_header, seed_event

UNKNOWN_ID = "64b7f0c2a1b2c3d4e5f60718"


def url(event_id) -> str:
    return f"/api/events/{event_id}/add-seats"


async def seats(db, event) -> int:
    return (await db.events.find_one({"_id": event["_id"]}))["seats_available"]


async def test_admin_can_add_seats(client, db, admin_token):
    event = await seed_event(db, seats_available=10)

    response = await client.post(url(event["_id"]), json={"seats": 50}, headers=auth_header(admin_token))

    assert response.status_code == 200
    assert response.json()["seats_available"] == 60
    assert await seats(db, event) == 60


async def test_regular_user_cannot_add_seats(client, db, user_token):
    event = await seed_event(db, seats_available=10)

    response = await client.post(url(event["_id"]), json={"seats": 50}, headers=auth_header(user_token))

    assert response.status_code == 403
    assert await seats(db, event) == 10


async def test_add_seats_requires_authentication(client):
    response = await client.post(url(UNKNOWN_ID), json={"seats": 5})
    assert response.status_code == 401


@pytest.mark.parametrize("seats_value", [0, -5, 2.5, "10", None, True, 1_000_001])
async def test_invalid_seat_counts_are_rejected_and_seats_unchanged(
    client, db, admin_token, seats_value
):
    event = await seed_event(db, seats_available=10)

    response = await client.post(
        url(event["_id"]), json={"seats": seats_value}, headers=auth_header(admin_token)
    )

    assert response.status_code == 422
    assert await seats(db, event) == 10


async def test_missing_seat_count_is_rejected(client, db, admin_token):
    event = await seed_event(db)

    response = await client.post(url(event["_id"]), json={}, headers=auth_header(admin_token))
    assert response.status_code == 422


async def test_add_seats_to_unknown_event_returns_404(client, admin_token):
    response = await client.post(url(UNKNOWN_ID), json={"seats": 5}, headers=auth_header(admin_token))
    assert response.status_code == 404


async def test_add_seats_with_malformed_id_returns_404(client, admin_token):
    response = await client.post(url("nope"), json={"seats": 5}, headers=auth_header(admin_token))
    assert response.status_code == 404


async def test_added_seats_make_a_sold_out_event_bookable_again(
    client, db, admin_token, user_token
):
    event = await seed_event(db, seats_available=0)
    await client.post(url(event["_id"]), json={"seats": 3}, headers=auth_header(admin_token))

    response = await client.post(
        f"/api/events/{event['_id']}/book", json={"tickets": 3}, headers=auth_header(user_token)
    )

    assert response.status_code == 201
    assert await seats(db, event) == 0


async def test_concurrent_seat_additions_are_all_applied(client, db, admin_token):
    event = await seed_event(db, seats_available=0)

    await asyncio.gather(
        *[
            client.post(url(event["_id"]), json={"seats": 1}, headers=auth_header(admin_token))
            for _ in range(10)
        ]
    )

    assert await seats(db, event) == 10
