from datetime import datetime, timezone

import pytest

from tests.conftest import auth_header, event_payload, future, seed_event

EVENTS = "/api/events"
SEARCH = "/api/events/search"
UNKNOWN_ID = "64b7f0c2a1b2c3d4e5f60718"  # well-formed but nonexistent


def names(response) -> list[str]:
    return [event["name"] for event in response.json()]


# ======================= create =======================

async def test_admin_can_create_event(client, admin_token):
    response = await client.post(EVENTS, json=event_payload(), headers=auth_header(admin_token))

    assert response.status_code == 201
    body = response.json()
    assert body["id"]
    assert body["event_code"] == "CON-001"
    assert body["name"] == "Rock Night"
    assert body["venue"] == "Wembley Arena"
    assert body["category"] == "concert"
    assert body["price"] == 49.99
    assert body["seats_available"] == 100


async def test_created_event_is_persisted(client, db, admin_token):
    await client.post(EVENTS, json=event_payload(), headers=auth_header(admin_token))

    stored = await db.events.find_one({"event_code": "CON-001"})
    assert stored["seats_available"] == 100


async def test_create_normalises_event_code_to_uppercase(client, admin_token):
    response = await client.post(
        EVENTS, json=event_payload(event_code="  con-001 "), headers=auth_header(admin_token)
    )
    assert response.json()["event_code"] == "CON-001"


async def test_create_rounds_price_to_two_decimals(client, admin_token):
    response = await client.post(
        EVENTS, json=event_payload(price=10.999), headers=auth_header(admin_token)
    )
    assert response.json()["price"] == 11.0


async def test_create_treats_naive_date_as_utc(client, admin_token):
    response = await client.post(
        EVENTS, json=event_payload(date="2030-01-01T10:00:00"), headers=auth_header(admin_token)
    )
    stored = datetime.fromisoformat(response.json()["date"].replace("Z", "+00:00"))
    assert stored == datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc)


async def test_create_converts_offset_date_to_utc(client, admin_token):
    response = await client.post(
        EVENTS,
        json=event_payload(date="2030-01-01T10:00:00+05:30"),
        headers=auth_header(admin_token),
    )
    stored = datetime.fromisoformat(response.json()["date"].replace("Z", "+00:00"))
    assert stored == datetime(2030, 1, 1, 4, 30, tzinfo=timezone.utc)


async def test_create_rejects_duplicate_event_code(client, admin_token):
    await client.post(EVENTS, json=event_payload(), headers=auth_header(admin_token))

    response = await client.post(
        EVENTS, json=event_payload(name="Other"), headers=auth_header(admin_token)
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "An event with this code already exists"


async def test_duplicate_event_code_check_ignores_case(client, admin_token):
    await client.post(EVENTS, json=event_payload(), headers=auth_header(admin_token))

    response = await client.post(
        EVENTS, json=event_payload(event_code="con-001"), headers=auth_header(admin_token)
    )
    assert response.status_code == 409


async def test_regular_user_cannot_create_event(client, user_token):
    response = await client.post(EVENTS, json=event_payload(), headers=auth_header(user_token))
    assert response.status_code == 403


async def test_create_requires_authentication(client):
    response = await client.post(EVENTS, json=event_payload())
    assert response.status_code == 401


@pytest.mark.parametrize(
    "override",
    [
        {"price": -1},
        {"seats_available": -5},
        {"seats_available": 1.5},
        {"category": "festival"},
        {"name": "   "},
        {"venue": ""},
        {"event_code": ""},
        {"date": "not-a-date"},
    ],
)
async def test_create_rejects_invalid_values(client, admin_token, override):
    response = await client.post(
        EVENTS, json=event_payload(**override), headers=auth_header(admin_token)
    )
    assert response.status_code == 422


async def test_create_rejects_missing_field(client, admin_token):
    payload = event_payload()
    del payload["name"]

    response = await client.post(EVENTS, json=payload, headers=auth_header(admin_token))
    assert response.status_code == 422


async def test_create_accepts_category_in_any_case(client, admin_token):
    response = await client.post(
        EVENTS, json=event_payload(category="Theatre"), headers=auth_header(admin_token)
    )
    assert response.json()["category"] == "theatre"


# ======================= list =======================

async def test_list_requires_authentication(client):
    response = await client.get(EVENTS)
    assert response.status_code == 401


async def test_list_is_empty_when_there_are_no_events(client, user_token):
    response = await client.get(EVENTS, headers=auth_header(user_token))

    assert response.status_code == 200
    assert response.json() == []


async def test_list_returns_only_upcoming_events(client, db, user_token):
    await seed_event(db, name="Past Gig", date=future(-1))
    await seed_event(db, name="Future Gig", date=future(5))

    response = await client.get(EVENTS, headers=auth_header(user_token))

    assert names(response) == ["Future Gig"]


async def test_list_is_sorted_by_date_soonest_first(client, db, user_token):
    await seed_event(db, name="Third", date=future(30))
    await seed_event(db, name="First", date=future(5))
    await seed_event(db, name="Second", date=future(10))

    response = await client.get(EVENTS, headers=auth_header(user_token))

    assert names(response) == ["First", "Second", "Third"]


# ======================= get one =======================

async def test_get_event_by_id(client, db, user_token):
    seeded = await seed_event(db, name="Findable")

    response = await client.get(f"{EVENTS}/{seeded['_id']}", headers=auth_header(user_token))

    assert response.status_code == 200
    assert response.json()["name"] == "Findable"


async def test_get_unknown_event_returns_404(client, user_token):
    response = await client.get(f"{EVENTS}/{UNKNOWN_ID}", headers=auth_header(user_token))
    assert response.status_code == 404


async def test_get_event_with_malformed_id_returns_404(client, user_token):
    response = await client.get(f"{EVENTS}/not-an-object-id", headers=auth_header(user_token))
    assert response.status_code == 404


async def test_get_event_requires_authentication(client):
    response = await client.get(f"{EVENTS}/{UNKNOWN_ID}")
    assert response.status_code == 401


# ======================= search =======================

async def test_search_requires_authentication(client):
    response = await client.get(SEARCH)
    assert response.status_code == 401


async def test_search_without_filters_returns_all_upcoming(client, db, user_token):
    await seed_event(db, name="A")
    await seed_event(db, name="B")
    await seed_event(db, name="Old", date=future(-3))

    response = await client.get(SEARCH, headers=auth_header(user_token))

    assert response.status_code == 200
    assert sorted(names(response)) == ["A", "B"]


async def test_search_by_name_is_partial_and_case_insensitive(client, db, user_token):
    await seed_event(db, name="Summer Rock Festival")
    await seed_event(db, name="Jazz Evening")

    response = await client.get(SEARCH, params={"name": "rock"}, headers=auth_header(user_token))

    assert names(response) == ["Summer Rock Festival"]


async def test_search_by_venue(client, db, user_token):
    await seed_event(db, name="At Arena", venue="City Arena")
    await seed_event(db, name="At Hall", venue="Town Hall")

    response = await client.get(SEARCH, params={"venue": "arena"}, headers=auth_header(user_token))

    assert names(response) == ["At Arena"]


async def test_search_by_category(client, db, user_token):
    await seed_event(db, name="Gig", category="concert")
    await seed_event(db, name="Match", category="sports")

    response = await client.get(
        SEARCH, params={"category": "sports"}, headers=auth_header(user_token)
    )

    assert names(response) == ["Match"]


async def test_search_by_date_range(client, db, user_token):
    await seed_event(db, name="Too Soon", date=future(10))
    await seed_event(db, name="In Range", date=future(20))
    await seed_event(db, name="Too Late", date=future(40))

    response = await client.get(
        SEARCH,
        params={"date_from": future(15).isoformat(), "date_to": future(30).isoformat()},
        headers=auth_header(user_token),
    )

    assert names(response) == ["In Range"]


async def test_search_by_price_range_is_inclusive(client, db, user_token):
    await seed_event(db, name="Cheap", price=10)
    await seed_event(db, name="Mid", price=50)
    await seed_event(db, name="Pricey", price=200)

    response = await client.get(
        SEARCH, params={"min_price": 10, "max_price": 50}, headers=auth_header(user_token)
    )

    assert sorted(names(response)) == ["Cheap", "Mid"]


async def test_search_with_min_price_only(client, db, user_token):
    await seed_event(db, name="Cheap", price=10)
    await seed_event(db, name="Pricey", price=200)

    response = await client.get(
        SEARCH, params={"min_price": 100}, headers=auth_header(user_token)
    )

    assert names(response) == ["Pricey"]


async def test_search_combines_filters_with_and(client, db, user_token):
    await seed_event(db, name="Rock Cheap", category="concert", price=20)
    await seed_event(db, name="Rock Pricey", category="concert", price=200)
    await seed_event(db, name="Rock Match", category="sports", price=20)

    response = await client.get(
        SEARCH,
        params={"name": "rock", "category": "concert", "max_price": 100},
        headers=auth_header(user_token),
    )

    assert names(response) == ["Rock Cheap"]


async def test_search_never_returns_past_events(client, db, user_token):
    await seed_event(db, name="Past Rock", date=future(-2))

    response = await client.get(SEARCH, params={"name": "rock"}, headers=auth_header(user_token))

    assert response.json() == []


async def test_search_treats_regex_characters_literally(client, db, user_token):
    await seed_event(db, name="Rock (Live) 2030")
    await seed_event(db, name="Rock Studio")

    response = await client.get(
        SEARCH, params={"name": "(Live)"}, headers=auth_header(user_token)
    )

    assert response.status_code == 200
    assert names(response) == ["Rock (Live) 2030"]


@pytest.mark.parametrize(
    "params",
    [
        {"min_price": 100, "max_price": 10},
        {"min_price": -1},
        {"category": "festival"},
        {"date_from": "2030-02-01T00:00:00Z", "date_to": "2030-01-01T00:00:00Z"},
        {"date_from": "garbage"},
        {"unknown_filter": "x"},
    ],
)
async def test_search_rejects_invalid_filters(client, user_token, params):
    response = await client.get(SEARCH, params=params, headers=auth_header(user_token))
    assert response.status_code == 422


# ======================= update =======================

async def test_admin_can_update_event(client, db, admin_token):
    seeded = await seed_event(db, name="Old Name", price=10)

    response = await client.put(
        f"{EVENTS}/{seeded['_id']}",
        json={"name": "New Name", "price": 25.5},
        headers=auth_header(admin_token),
    )

    assert response.status_code == 200
    assert response.json()["name"] == "New Name"
    assert response.json()["price"] == 25.5
    stored = await db.events.find_one({"_id": seeded["_id"]})
    assert stored["name"] == "New Name"


async def test_partial_update_leaves_other_fields_unchanged(client, db, admin_token):
    seeded = await seed_event(db, name="Keep Me", venue="Keep Venue", seats_available=42)

    await client.put(
        f"{EVENTS}/{seeded['_id']}", json={"price": 99}, headers=auth_header(admin_token)
    )

    stored = await db.events.find_one({"_id": seeded["_id"]})
    assert (stored["name"], stored["venue"], stored["seats_available"]) == ("Keep Me", "Keep Venue", 42)


async def test_update_cannot_change_seats(client, db, admin_token):
    seeded = await seed_event(db, seats_available=42)

    response = await client.put(
        f"{EVENTS}/{seeded['_id']}",
        json={"seats_available": 999},
        headers=auth_header(admin_token),
    )

    assert response.status_code == 422
    stored = await db.events.find_one({"_id": seeded["_id"]})
    assert stored["seats_available"] == 42


async def test_update_with_empty_body_is_rejected(client, db, admin_token):
    seeded = await seed_event(db)

    response = await client.put(
        f"{EVENTS}/{seeded['_id']}", json={}, headers=auth_header(admin_token)
    )
    assert response.status_code == 422


async def test_update_rejects_explicit_null(client, db, admin_token):
    seeded = await seed_event(db)

    response = await client.put(
        f"{EVENTS}/{seeded['_id']}", json={"name": None}, headers=auth_header(admin_token)
    )
    assert response.status_code == 422


async def test_update_rejects_event_code_used_by_another_event(client, db, admin_token):
    await seed_event(db, event_code="TAKEN-1")
    other = await seed_event(db, event_code="OTHER-1")

    response = await client.put(
        f"{EVENTS}/{other['_id']}",
        json={"event_code": "taken-1"},
        headers=auth_header(admin_token),
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "An event with this code already exists"
    stored = await db.events.find_one({"_id": other["_id"]})
    assert stored["event_code"] == "OTHER-1"


async def test_update_may_keep_the_events_own_code(client, db, admin_token):
    seeded = await seed_event(db, event_code="MINE-1")

    response = await client.put(
        f"{EVENTS}/{seeded['_id']}",
        json={"event_code": "MINE-1", "name": "Renamed"},
        headers=auth_header(admin_token),
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Renamed"


async def test_update_unknown_event_returns_404(client, admin_token):
    response = await client.put(
        f"{EVENTS}/{UNKNOWN_ID}", json={"name": "X"}, headers=auth_header(admin_token)
    )
    assert response.status_code == 404


async def test_update_with_malformed_id_returns_404(client, admin_token):
    response = await client.put(
        f"{EVENTS}/nope", json={"name": "X"}, headers=auth_header(admin_token)
    )
    assert response.status_code == 404


async def test_regular_user_cannot_update_event(client, db, user_token):
    seeded = await seed_event(db, name="Untouched")

    response = await client.put(
        f"{EVENTS}/{seeded['_id']}", json={"name": "Hacked"}, headers=auth_header(user_token)
    )

    assert response.status_code == 403
    stored = await db.events.find_one({"_id": seeded["_id"]})
    assert stored["name"] == "Untouched"


async def test_update_requires_authentication(client):
    response = await client.put(f"{EVENTS}/{UNKNOWN_ID}", json={"name": "X"})
    assert response.status_code == 401


# ======================= delete =======================

async def test_admin_can_delete_event(client, db, admin_token):
    seeded = await seed_event(db)

    response = await client.delete(
        f"{EVENTS}/{seeded['_id']}", headers=auth_header(admin_token)
    )

    assert response.status_code == 204
    assert await db.events.find_one({"_id": seeded["_id"]}) is None


async def test_delete_unknown_event_returns_404(client, admin_token):
    response = await client.delete(f"{EVENTS}/{UNKNOWN_ID}", headers=auth_header(admin_token))
    assert response.status_code == 404


async def test_regular_user_cannot_delete_event(client, db, user_token):
    seeded = await seed_event(db)

    response = await client.delete(
        f"{EVENTS}/{seeded['_id']}", headers=auth_header(user_token)
    )

    assert response.status_code == 403
    assert await db.events.find_one({"_id": seeded["_id"]}) is not None


async def test_delete_requires_authentication(client):
    response = await client.delete(f"{EVENTS}/{UNKNOWN_ID}")
    assert response.status_code == 401
