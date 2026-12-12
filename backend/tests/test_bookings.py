import asyncio

import pytest
from bson import ObjectId

from tests.conftest import auth_header, future, seed_booking, seed_event

MY_BOOKINGS = "/api/bookings/me"
UNKNOWN_ID = "64b7f0c2a1b2c3d4e5f60718"


def book_url(event_id) -> str:
    return f"/api/events/{event_id}/book"


def cancel_url(booking_id) -> str:
    return f"/api/bookings/{booking_id}/cancel"


async def seats(db, event) -> int:
    return (await db.events.find_one({"_id": event["_id"]}))["seats_available"]


# ======================= booking =======================

async def test_user_can_book_tickets(client, db, user_token):
    event = await seed_event(db, price=50, seats_available=100)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": 2}, headers=auth_header(user_token)
    )

    assert response.status_code == 201
    body = response.json()
    assert body["tickets"] == 2
    assert body["price_per_ticket"] == 50.0
    assert body["total_price"] == 100.0
    assert body["status"] == "confirmed"
    assert body["event_id"] == str(event["_id"])
    assert body["can_cancel"] is True
    assert body["booked_at"]


async def test_booking_decreases_seats_available(client, db, user_token):
    event = await seed_event(db, seats_available=100)

    await client.post(book_url(event["_id"]), json={"tickets": 2}, headers=auth_header(user_token))

    assert await seats(db, event) == 98


async def test_booking_is_stored_with_user_event_tickets_total_time_and_status(
    client, db, user_token, user_id
):
    event = await seed_event(db, price=20)

    await client.post(book_url(event["_id"]), json={"tickets": 3}, headers=auth_header(user_token))

    stored = await db.bookings.find_one({"event_id": event["_id"]})
    assert stored["user_id"] == user_id
    assert stored["tickets"] == 3
    assert stored["total_price"] == 60.0
    assert stored["status"] == "confirmed"
    assert stored["booked_at"] is not None


async def test_total_price_is_rounded_to_cents(client, db, user_token):
    event = await seed_event(db, price=19.99)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": 3}, headers=auth_header(user_token)
    )

    assert response.json()["total_price"] == 59.97


async def test_booking_keeps_price_paid_even_if_event_price_changes_later(
    client, db, user_token, admin_token
):
    event = await seed_event(db, price=10)
    await client.post(book_url(event["_id"]), json={"tickets": 2}, headers=auth_header(user_token))

    await client.put(
        f"/api/events/{event['_id']}", json={"price": 99}, headers=auth_header(admin_token)
    )

    booking = (await client.get(MY_BOOKINGS, headers=auth_header(user_token))).json()[0]
    assert booking["price_per_ticket"] == 10.0
    assert booking["total_price"] == 20.0


async def test_can_book_exactly_the_remaining_seats(client, db, user_token):
    event = await seed_event(db, seats_available=4)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": 4}, headers=auth_header(user_token)
    )

    assert response.status_code == 201
    assert await seats(db, event) == 0


async def test_cannot_book_more_tickets_than_seats_available(client, db, user_token):
    event = await seed_event(db, seats_available=3)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": 5}, headers=auth_header(user_token)
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Only 3 seats available"
    assert await seats(db, event) == 3
    assert await db.bookings.count_documents({}) == 0


async def test_cannot_book_a_sold_out_event(client, db, user_token):
    event = await seed_event(db, seats_available=0)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": 1}, headers=auth_header(user_token)
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "This event is sold out"


@pytest.mark.parametrize("tickets", [0, -1, 1.5, "2", None, True, 2.0, 1_000_001])
async def test_invalid_ticket_counts_are_rejected_and_seats_unchanged(
    client, db, user_token, tickets
):
    event = await seed_event(db, seats_available=10)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": tickets}, headers=auth_header(user_token)
    )

    assert response.status_code == 422
    assert await seats(db, event) == 10
    assert await db.bookings.count_documents({}) == 0


async def test_missing_ticket_count_is_rejected(client, db, user_token):
    event = await seed_event(db)

    response = await client.post(book_url(event["_id"]), json={}, headers=auth_header(user_token))
    assert response.status_code == 422


async def test_cannot_book_an_event_that_has_started(client, db, user_token):
    event = await seed_event(db, date=future(-1), seats_available=10)

    response = await client.post(
        book_url(event["_id"]), json={"tickets": 1}, headers=auth_header(user_token)
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "This event has already started"
    assert await seats(db, event) == 10


async def test_booking_unknown_event_returns_404(client, user_token):
    response = await client.post(
        book_url(UNKNOWN_ID), json={"tickets": 1}, headers=auth_header(user_token)
    )
    assert response.status_code == 404


async def test_booking_with_malformed_event_id_returns_404(client, user_token):
    response = await client.post(
        book_url("nope"), json={"tickets": 1}, headers=auth_header(user_token)
    )
    assert response.status_code == 404


async def test_booking_requires_authentication(client):
    response = await client.post(book_url(UNKNOWN_ID), json={"tickets": 1})
    assert response.status_code == 401


async def test_concurrent_bookings_never_oversell(client, db, user_token):
    event = await seed_event(db, seats_available=5)

    responses = await asyncio.gather(
        *[
            client.post(
                book_url(event["_id"]), json={"tickets": 1}, headers=auth_header(user_token)
            )
            for _ in range(10)
        ]
    )

    assert sorted(r.status_code for r in responses) == [201] * 5 + [409] * 5
    assert await seats(db, event) == 0
    assert await db.bookings.count_documents({"event_id": event["_id"]}) == 5


# ======================= my bookings =======================

async def test_my_bookings_requires_authentication(client):
    response = await client.get(MY_BOOKINGS)
    assert response.status_code == 401


async def test_my_bookings_is_empty_for_a_new_user(client, user_token):
    response = await client.get(MY_BOOKINGS, headers=auth_header(user_token))

    assert response.status_code == 200
    assert response.json() == []


async def test_my_bookings_lists_only_my_own(client, db, user_token, user_id):
    event = await seed_event(db)
    await seed_booking(db, user_id=user_id, event=event, tickets=1)
    await seed_booking(db, user_id=ObjectId(), event=event, tickets=7)

    response = await client.get(MY_BOOKINGS, headers=auth_header(user_token))

    assert [b["tickets"] for b in response.json()] == [1]


async def test_my_bookings_are_newest_first(client, db, user_token, user_id):
    event = await seed_event(db)
    await seed_booking(db, user_id=user_id, event=event, tickets=1, booked_at=future(-2))
    await seed_booking(db, user_id=user_id, event=event, tickets=3, booked_at=future(-1))

    response = await client.get(MY_BOOKINGS, headers=auth_header(user_token))

    assert [b["tickets"] for b in response.json()] == [3, 1]


async def test_my_bookings_include_event_details(client, db, user_token, user_id):
    event = await seed_event(db, name="Big Show", venue="Main Hall", event_code="BIG-1")
    await seed_booking(db, user_id=user_id, event=event)

    booking = (await client.get(MY_BOOKINGS, headers=auth_header(user_token))).json()[0]

    assert booking["event_name"] == "Big Show"
    assert booking["venue"] == "Main Hall"
    assert booking["event_code"] == "BIG-1"
    assert booking["event_date"]


async def test_can_cancel_is_true_only_for_confirmed_bookings_of_future_events(
    client, db, user_token, user_id
):
    upcoming = await seed_event(db, name="Upcoming")
    started = await seed_event(db, name="Started", date=future(-1))
    await seed_booking(db, user_id=user_id, event=upcoming, tickets=1)
    await seed_booking(db, user_id=user_id, event=upcoming, tickets=2, status="cancelled")
    await seed_booking(db, user_id=user_id, event=started, tickets=3)

    bookings = (await client.get(MY_BOOKINGS, headers=auth_header(user_token))).json()

    can_cancel = {b["tickets"]: b["can_cancel"] for b in bookings}
    assert can_cancel == {1: True, 2: False, 3: False}


async def test_my_bookings_survive_a_deleted_event_using_the_stored_snapshot(
    client, db, user_token, user_id
):
    gone = {"_id": ObjectId(), "event_code": "GONE-1", "name": "Gone Show",
            "venue": "Old Hall", "price": 10.0}
    await seed_booking(db, user_id=user_id, event=gone, status="cancelled")

    booking = (await client.get(MY_BOOKINGS, headers=auth_header(user_token))).json()[0]

    assert booking["event_name"] == "Gone Show"
    assert booking["event_date"] is None
    assert booking["can_cancel"] is False


# ======================= cancel =======================

async def test_user_can_cancel_own_booking_and_seats_return(client, db, user_token, user_id):
    event = await seed_event(db, seats_available=98)
    booking = await seed_booking(db, user_id=user_id, event=event, tickets=2)

    response = await client.post(cancel_url(booking["_id"]), headers=auth_header(user_token))

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    assert response.json()["can_cancel"] is False
    assert await seats(db, event) == 100
    stored = await db.bookings.find_one({"_id": booking["_id"]})
    assert stored["status"] == "cancelled"
    assert stored["cancelled_at"] is not None


async def test_cannot_cancel_a_booking_twice(client, db, user_token, user_id):
    event = await seed_event(db, seats_available=98)
    booking = await seed_booking(db, user_id=user_id, event=event, tickets=2)
    await client.post(cancel_url(booking["_id"]), headers=auth_header(user_token))

    response = await client.post(cancel_url(booking["_id"]), headers=auth_header(user_token))

    assert response.status_code == 409
    assert response.json()["detail"] == "This booking has already been cancelled"
    assert await seats(db, event) == 100  # returned once, not twice


async def test_another_user_cannot_cancel_my_booking(
    client, db, user_token, user_id, other_user_token
):
    event = await seed_event(db, seats_available=98)
    booking = await seed_booking(db, user_id=user_id, event=event, tickets=2)

    response = await client.post(cancel_url(booking["_id"]), headers=auth_header(other_user_token))

    assert response.status_code == 403
    stored = await db.bookings.find_one({"_id": booking["_id"]})
    assert stored["status"] == "confirmed"
    assert await seats(db, event) == 98


async def test_admin_cannot_cancel_someone_elses_booking(
    client, db, user_token, user_id, admin_token
):
    event = await seed_event(db)
    booking = await seed_booking(db, user_id=user_id, event=event)

    response = await client.post(cancel_url(booking["_id"]), headers=auth_header(admin_token))

    assert response.status_code == 403


async def test_cannot_cancel_after_the_event_has_started(client, db, user_token, user_id):
    event = await seed_event(db, date=future(-1), seats_available=98)
    booking = await seed_booking(db, user_id=user_id, event=event, tickets=2)

    response = await client.post(cancel_url(booking["_id"]), headers=auth_header(user_token))

    assert response.status_code == 409
    stored = await db.bookings.find_one({"_id": booking["_id"]})
    assert stored["status"] == "confirmed"
    assert await seats(db, event) == 98


async def test_cancelling_unknown_booking_returns_404(client, user_token):
    response = await client.post(cancel_url(UNKNOWN_ID), headers=auth_header(user_token))
    assert response.status_code == 404


async def test_cancelling_with_malformed_id_returns_404(client, user_token):
    response = await client.post(cancel_url("nope"), headers=auth_header(user_token))
    assert response.status_code == 404


async def test_cancel_requires_authentication(client):
    response = await client.post(cancel_url(UNKNOWN_ID))
    assert response.status_code == 401


async def test_concurrent_cancels_release_seats_only_once(client, db, user_token, user_id):
    event = await seed_event(db, seats_available=98)
    booking = await seed_booking(db, user_id=user_id, event=event, tickets=2)

    responses = await asyncio.gather(
        *[client.post(cancel_url(booking["_id"]), headers=auth_header(user_token)) for _ in range(2)]
    )

    assert sorted(r.status_code for r in responses) == [200, 409]
    assert await seats(db, event) == 100


# ======================= deleting events that have bookings =======================

async def test_event_with_confirmed_bookings_cannot_be_deleted(client, db, admin_token):
    event = await seed_event(db)
    await seed_booking(db, user_id=ObjectId(), event=event)

    response = await client.delete(f"/api/events/{event['_id']}", headers=auth_header(admin_token))

    assert response.status_code == 409
    assert response.json()["detail"] == "Cannot delete an event that has confirmed bookings"
    assert await db.events.find_one({"_id": event["_id"]}) is not None


async def test_event_with_only_cancelled_bookings_can_be_deleted(client, db, admin_token):
    event = await seed_event(db)
    await seed_booking(db, user_id=ObjectId(), event=event, status="cancelled")

    response = await client.delete(f"/api/events/{event['_id']}", headers=auth_header(admin_token))

    assert response.status_code == 204
