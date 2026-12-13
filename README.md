# Stubbs — Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata.

- **Backend:** Node.js, TypeScript, Express, SQLite (`better-sqlite3`, on-disk), JWT auth, Zod validation, Jest + Supertest
- **Frontend:** React (Vite), Tailwind CSS v4, HTML5/CSS3, Vitest

Users register/log in, browse and search upcoming events, book a chosen number of tickets, and cancel before the event starts. Admins add, edit and delete events and add seats.

## Setup

Requires Node 20+.

```bash
# Backend (http://localhost:4000)
cd backend
npm install
cp .env.example .env      # optional; sensible dev defaults exist
npm run seed              # optional demo data (admin@demo.com / admin123, user@demo.com / user1234)
npm run dev

# Frontend (http://localhost:5173), in a second terminal
cd frontend
npm install
npm run dev
```

The dev server proxies `/api` to the backend. For a deployed frontend set `VITE_API_URL` to the API origin.

**Admin accounts:** register with an `adminCode` equal to the backend `ADMIN_CODE` env var (default `admin123`). The registration form has an optional "Admin code" field.

## Tests

```bash
cd backend && npm test          # 48 tests
cd backend && npm run coverage  # coverage report
cd frontend && npm test         # UI logic tests
```

Latest run: [docs/TEST_REPORT.txt](docs/TEST_REPORT.txt) (all passing, ~98% statement coverage on the backend).

## API

| Method | Path | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/events`, `/api/events/search` | user |
| POST/PUT/DELETE | `/api/events`, `/api/events/:id` | admin |
| POST | `/api/events/:id/add-seats` | admin |
| POST | `/api/events/:id/book` `{ "tickets": 2 }` | user |
| GET | `/api/bookings/me` | user |
| POST | `/api/bookings/:id/cancel` | owner only |

Search params: `name`, `venue`, `category`, `from`, `to` (ISO dates), `minPrice`, `maxPrice`.

## Business rules (all covered by tests)

- Event codes are unique (create and update return 409 otherwise).
- Tickets must be a whole number >= 1 and <= seats available; invalid requests leave seats unchanged.
- Past or started events cannot be booked.
- A booking stores user, event, tickets, total (price at booking time x tickets), time and status.
- Only the owner can cancel, only before the event starts, never twice; cancelling returns seats.
- Booking and cancelling run inside DB transactions so seat counts stay consistent.

## Design notes

`routes (app.ts) -> services (Auth/Event/Booking) -> SQLite`. Services own the rules and receive the DB handle by injection, so tests run against a real throwaway SQLite file. Errors are `HttpError`s handled in one middleware.

## Screenshots

> TODO: add screenshots of login, events, booking modal, My Bookings and admin pages to `docs/` and link them here.

## My AI Usage

> Edit this section so it is true to your own experience before submitting.

- **Tool:** Claude (Anthropic).
- **How:** Claude generated the scaffolding, the tests-first suites, the service implementations, the React UI and this documentation. Tests were written and run failing (red) before each implementation (green), visible in the commit history. Every AI-assisted commit carries a `Co-authored-by` trailer.
- **Corrections made along the way:** pinning TypeScript 5 for ts-jest, adapting to the Zod 4 API, fixing a wrong test expectation.
- **Reflection:** *(write your own: what it sped up, what you reviewed, what you would do differently.)*

Full chat history: see [`prompts/`](prompts/).
