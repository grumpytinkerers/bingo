# Roadmap

## Phase 1 — Foundation (current)

- Single multi-stage Docker image: Vite React frontend + Node TypeScript API
- SQLite at `/data/bingo.db`, `GET /health`
- Password gate with zero leakage of other games
- Solo 5x5 boards with FREE center, daubs, win detection
- Optional synced rooms (create/join/call + SSE)
- `/admin` CRUD for games and phrases (24-phrase minimum)
- Seeded `bodycam` and `apple` games
- CI: typecheck, tests, build, gitleaks, GHCR publish

## Later

- Export/import phrase packs
- Spectator mode for rooms
- Optional PostgreSQL for larger deployments
- Richer theme presets beyond color tokens
