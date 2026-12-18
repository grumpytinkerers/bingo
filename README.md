# Bingo

Themed 5x5 bingo boards behind a password gate. Solo cards by default; optional synced rooms for live calling. Single Docker image: Node serves the API and the built React UI, with SQLite at `/data/bingo.db`.

## Features

- Password entry opens one game board; other games stay hidden from unauthenticated clients
- Solo mode: unique shuffled card per browser in `localStorage`, local daubing, win detection
- Synced rooms: short room codes, host calls, live state over SSE, room win announcements
- Admin CRUD for games and phrase lists (24-phrase minimum, bulk paste)
- Seeded starter games: `bodycam`, `apple`, `wwdc27`, and `npi27` (editable in `/admin`)
- Each game can carry an animated mesh-gradient palette (`meshColors`, `meshSpeed`, `meshStyle`); a background image still overrides it when set

## Quick start (Docker)

```bash
docker build -t bingo:local .
docker run --rm -p 3000:3000 \
  -e ADMIN_PASSWORD=change-me \
  -e SESSION_SECRET=change-me-too \
  -v bingo-data:/data \
  bingo:local
```

Open `http://localhost:3000`. Health check: `GET /health`.

## Local development

```bash
# Terminal 1 — API (proxies static in production; Vite separately in dev)
cd server && npm ci && npm run dev

# Terminal 2 — UI
cd frontend && npm ci && npm run dev
```

Root scripts:

```bash
npm run typecheck
npm test
npm run build
```

## Configuration

| Variable | Purpose |
| --- | --- |
| `PORT` | Listen port (default `3000`) |
| `DB_PATH` | SQLite path (default `/data/bingo.db`) |
| `ADMIN_PASSWORD` | Admin login password (if unset, first-run setup stores a hashed password) |
| `SESSION_SECRET` | HMAC secret for signed admin session cookies |
| `COOKIE_SECURE` | Set `false` for HTTP local admin cookies (default `true`) |

Volume: mount persistent storage at `/data`.

## API sketch

- `GET /health` — liveness JSON
- `POST /api/enter` — validate game password; returns that game only
- `GET /api/games/:slug/phrases` — phrases for an entered game (session/token required)
- Room endpoints under `/api/rooms` (create, join, call, SSE stream)
- Admin under `/api/admin` (cookie session)

## Licence

MIT.
