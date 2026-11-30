# Dev handoff (for new Cursor chats)

**Use:** `@docs/dev_handoff.md` instead of pasting long thread history. Update this file when project state meaningfully changes.

---

## Scope

- **Local dev desk only** (not production deploy). See [security & testing plan](security_testing_implementation_plan.md) for dev completion status.

## Stack (short)

- **Frontend:** Next.js 15, Zustand, `/api/*` → backend via `INTERNAL_API_URL`
- **Backend:** NestJS 11, Prisma, JWT in HttpOnly cookie `blotter_session`
- **Data:** PostgreSQL + Redis (SSE pub/sub, BullMQ audit)

## What’s done

- Desk auth (login/logout/me), RBAC (`TRADER`, `RISK_COMPLIANCE`, `ADMIN`), book scoping, audit `performedBy`
- Test layers: unit, Testcontainers integration, Playwright E2E; GitHub Actions CI
- Browser-verified: trader flow + risk read-only UI (no Book Trade)

## Run locally (known-good as of Nov 2025)

```bash
docker compose up -d postgres redis backend
cd frontend && INTERNAL_API_URL=http://127.0.0.1:4000 npm run dev
```

- UI: http://localhost:3000/login
- Seeds: `trader@desk.local`, `risk@desk.local`, `admin@desk.local` — password `DeskPass123!`

## Gotchas

| Issue | Workaround |
| --- | --- |
| Host PostgreSQL on `:5432` | Don’t run Prisma from host against `localhost:5432` if macOS PG shadows Docker; use `docker compose exec backend` for DB ops |
| Full Compose frontend image | `frontend/Dockerfile` `npm ci` may fail on build; dev UI via host `npm run dev` |
| Middleware | Must allow `/api/*` through without redirecting to `/login` or login POST breaks |

## Open / follow-ups

- [ ] Commit & push middleware `/api` bypass if not yet on `origin/main`
- [ ] Optional: fix frontend Docker `npm ci` for all-in-Compose UI
- [ ] Prod overlay: `docker-compose.prod.yml` is reference-only for dev work

## Key files

| Area | Path |
| --- | --- |
| Route protection | `frontend/src/middleware.ts` |
| API proxy | `frontend/next.config.ts` |
| Auth | `backend/src/modules/auth/` |
| RBAC | `backend/src/modules/auth/guards/` |
| Trades + books | `backend/src/modules/trades/trades.service.ts` |

## Suggested first message in a new chat

```text
@docs/dev_handoff.md
Task: [one line only]
```