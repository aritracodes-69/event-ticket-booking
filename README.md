# Stubly: Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata: a **FastAPI + MongoDB** REST API with JWT auth, and a **React + Tailwind** single-page app.
Users browse and search upcoming events, book tickets and cancel bookings. Admins create, edit and delete events and add seats.

## Screenshots

| Login | Events dashboard |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Events](docs/screenshots/02-events.png) |

| Booking modal | My bookings |
|---|---|
| ![Book](docs/screenshots/03-book-modal.png) | ![Bookings](docs/screenshots/04-my-bookings.png) |

| Admin: event form | API docs (Swagger) |
|---|---|
| ![Admin](docs/screenshots/05-admin-form.png) | ![Swagger](docs/screenshots/06-swagger.png) |

## Tech stack

| Layer | Choice |
|---|---|
| API | Python 3.12, FastAPI, Pydantic v2 |
| Database | MongoDB 7 (PyMongo async driver), run with Docker |
| Auth | JWT (PyJWT), bcrypt password hashing |
| Frontend | React, Vite, Tailwind CSS v4, React Router |
| Tests | pytest + pytest-asyncio + httpx (backend), Vitest + Testing Library (frontend) |

## Features and business rules

- **Auth:** register and log in; token-based access to all event and booking endpoints. Public registration always creates a normal `user`; admins are created with a CLI command.
- **Events:** unique, case-insensitive event code; category (concert, conference, sports, theatre); date and time; price; seats available. Listing and search return **upcoming events only**.
- **Search:** by name, venue, category, date range and price range, all combinable.
- **Booking:** tickets must be a whole number of at least 1 and no more than the seats available. Seats are decremented with a **single atomic MongoDB update**, so concurrent buyers can never oversell. Past events cannot be booked.
- **Booking record:** user, event, tickets, price per ticket and total (the price at the time of booking), booking time, status (`confirmed` or `cancelled`).
- **Cancellation:** only the booking's owner, only before the event starts, never twice. Tickets return to the event's seats (also atomic, so a double-click cannot return seats twice).
- **Admin:** create, update and delete events; add seats. Deleting an event with confirmed bookings is refused.

## API

All endpoints except register and login need `Authorization: Bearer <token>`. Interactive docs: http://127.0.0.1:8000/docs

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | public | Create an account, returns a token |
| POST | `/api/auth/login` | public | Log in, returns a token |
| GET | `/api/auth/me` | user | Current user |
| GET | `/api/events` | user | Upcoming events, soonest first |
| GET | `/api/events/search` | user | Filter by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| GET | `/api/events/{id}` | user | One event |
| POST | `/api/events` | admin | Create an event |
| PUT | `/api/events/{id}` | admin | Update event details (partial) |
| DELETE | `/api/events/{id}` | admin | Delete an event |
| POST | `/api/events/{id}/add-seats` | admin | `{ "seats": 50 }` |
| POST | `/api/events/{id}/book` | user | `{ "tickets": 2 }` |
| GET | `/api/bookings/me` | user | My bookings, newest first |
| POST | `/api/bookings/{id}/cancel` | owner | Cancel a booking |

Errors use `{ "detail": "..." }`: `422` invalid input, `401` not authenticated, `403` not allowed, `404` not found, `409` rule violation (duplicate event code, sold out, event started, already cancelled, event has bookings).

## Project structure

```
backend/
  app/
    routers/        HTTP layer: validation, auth dependencies, response models
    services/       business rules (booking, cancellation, events, auth)
    repositories/   all MongoDB access
    schemas/        Pydantic request/response models
  tests/            pytest suite (runs against a real MongoDB test database)
frontend/
  src/
    api/            fetch client with token handling and readable errors
    components/     EventCard (ticket-stub design), modals, filters, navbar
    context/        auth and toast state
    pages/          login, register, events, my bookings
    lib/            formatting and event-status rules
docker-compose.yml  MongoDB
scripts/            test-report.sh
```

Design notes: routers call services and services call repositories (single responsibility, dependencies injected through FastAPI). Seat changes and cancellation are single atomic updates rather than read-then-write. Seats are not editable through the update endpoint, so an edit can never overwrite seats that were just booked.

## Run it locally (Ubuntu)

Prerequisites: Python 3.10+, Node 20+, Docker.

```bash
sudo apt update
sudo apt install -y python3 python3-venv python3-pip git curl
# Docker: sudo apt install -y docker.io docker-compose-v2 && sudo usermod -aG docker $USER  (then log out and in)
# Node 20+: https://nodejs.org (or nvm)
```

**1. Database**
```bash
docker compose up -d
```

**2. Backend** (http://127.0.0.1:8000)
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # then set JWT_SECRET to a long random string
python -m app.cli --name Admin --email admin@example.com --password adminpass123   # creates an admin
uvicorn app.main:app --reload
```

**3. Frontend** (http://localhost:5173), in a second terminal
```bash
cd frontend
npm install
npm run dev
```
The dev server proxies `/api` to the backend on port 8000. For a separate deployment set `VITE_API_URL`.

Log in as `admin@example.com` / `adminpass123` to see the admin controls, and register a second account to book as a regular user.

## Tests

```bash
docker compose up -d                     # the backend tests use a real MongoDB database
cd backend && source .venv/bin/activate && pytest --cov=app --cov-report=term-missing
cd ../frontend && npm test
./scripts/test-report.sh                 # runs both and writes TEST_REPORT.md
```

The full output of both suites is in **[TEST_REPORT.md](TEST_REPORT.md)**.

The backend suite covers auth, event CRUD and search, booking, add-seats and cancellation, including concurrency tests (parallel bookings of the last seats never oversell; parallel cancels release seats once). The frontend suite covers the API client, event-status rules, the event card (Book disabled when sold out or started), the booking modal, auth pages, the events dashboard (search, booking, admin actions) and My Bookings.

## TDD process

Each feature was built red-green: tests were committed first and shown failing, then the implementation was committed to make them pass. The git history shows `test:` commits followed by `feat:` commits for every backend phase (auth, events, bookings) and for the frontend core, pages and admin UI.

## My AI Usage

**Tools:** Claude (Anthropic) in the claude.ai chat interface. The full conversation is exported in the [`prompts/`](prompts/) folder. No other AI tool was used.

**How I used it:**
- **Planning:** I gave Claude the assessment PDF and chose FastAPI and MongoDB; it proposed the layered architecture, the API behaviour for edge cases (status codes, atomic seat updates, what happens when an event with bookings is deleted) and the phase-by-phase plan.
- **Tests first:** For every phase Claude drafted the test suite before the implementation. I ran the tests to confirm they failed, committed them, then added the implementation and committed again so the history shows red then green.
- **Implementation:** Claude generated the FastAPI routers, services and repositories, and the React components, pages and Tailwind styling. I ran everything locally, since Claude could not execute the code in its environment.
- **Debugging:** I pasted real error output back into the chat. This led to the fix for MongoDB crashing mid-test-run (the container hit its open-file limit, which I fixed in `docker-compose.yml`), and to cleaning up my git author identity and file ownership.

**Reflection:** (written in my own words, see below)

Every commit that involved AI carries a `Co-authored-by: Claude` trailer.
