# Broker Equity Trade Blotter

A real-time **Broker Equity Trade Blotter** for **local development**: **NestJS**, **Next.js (App Router)**, **PostgreSQL (Prisma)**, **BullMQ**, **Redis Pub/Sub**, and **Server-Sent Events (SSE)**.

Desk users sign in with JWT sessions (`HttpOnly` cookies), role-based access, and audit fields tied to authenticated traders—not client-supplied trader IDs.

---

## Project structure

```text
trade-blotter/
├── docker-compose.yml          # Dev stack: Postgres, Redis, backend, frontend
├── docker-compose.prod.yml     # Optional reference overlay (not used for dev)
├── .env.example
├── docs/                       # Architecture & security/testing plans
├── database/init.sql
├── backend/                    # NestJS + Fastify + Prisma + BullMQ + auth
└── frontend/                   # Next.js + Zustand + TanStack Table
```

---

## Prerequisites

- **Node.js 22+** and **npm**
- **Docker Desktop** (Compose, and Testcontainers for backend integration tests)
- **Git**

---

## Environment variables

From the repo root:

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Set automatically in Compose for the backend service; for local backend use `postgresql://blotter_user:blotter_pass@localhost:5432/trade_blotter?schema=public` |
| `REDIS_URL` | `redis://localhost:6379` (local) or `redis://redis:6379` (Compose network) |
| `JWT_SECRET` | Dev signing key (min 16 chars); change if you reset sessions |
| `CORS_ORIGIN` | `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | Leave **empty** so the browser calls same-origin `/api/*` (recommended) |
| `INTERNAL_API_URL` | Where Next.js proxies API traffic (`http://127.0.0.1:4000` locally, `http://backend:4000` in Compose) |

Postgres and Redis ports are published on localhost in **dev** on purpose so you can connect with Prisma Studio, `psql`, or `redis-cli`.

---

## Option 1: Docker Compose (recommended)

```bash
docker-compose up --build
```

Add `-d` to run in the background.

**First run (schema):** if the backend fails on missing tables, apply the schema once:

```bash
docker-compose exec backend npx prisma migrate deploy
# or: docker-compose exec backend npx prisma db push
```

### URLs

| Service | URL |
| --- | --- |
| UI (sign-in) | [http://localhost:3000/login](http://localhost:3000/login) |
| Blotter (after login) | [http://localhost:3000](http://localhost:3000) |
| Backend health (public) | [http://localhost:4000/health](http://localhost:4000/health) |
| Trade API | `http://localhost:4000/api/trades` (requires session cookie) |
| SSE (requires session) | `http://localhost:4000/api/trades/stream` |

The Next.js app rewrites `/api/*` to the backend so session cookies stay on **port 3000**.

### Stop / reset data

```bash
docker-compose down
docker-compose down -v   # drops volumes; fresh trade + desk user seed on next boot
```

On first boot with an empty database, the backend seeds **250 trades** and **desk users** (see [Desk authentication](#desk-authentication-development)).

---

## Option 2: Local app code + Docker for databases

### 1. Start Postgres and Redis

```bash
docker-compose up -d postgres redis
```

### 2. Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy   # or: npx prisma db push

export PORT=4000
export DATABASE_URL="postgresql://blotter_user:blotter_pass@localhost:5432/trade_blotter?schema=public"
export REDIS_URL="redis://localhost:6379"
export CORS_ORIGIN="http://localhost:3000"
export JWT_SECRET="dev-only-change-me-32chars!!"

npm run start:dev
```

### 3. Frontend

```bash
cd frontend
npm install

# Proxy /api/* to the backend (recommended — same-origin cookies)
export INTERNAL_API_URL="http://127.0.0.1:4000"
# Leave NEXT_PUBLIC_API_URL unset or empty

npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login).

---

## Desk authentication (development)

Seeded on first backend start when `desk_users` is empty. Password for all accounts: **`DeskPass123!`**

| Email | Role | Trader code | Notes |
| --- | --- | --- | --- |
| `trader@desk.local` | TRADER | `JSMITH` | Books/amends/cancels in `EQUITIES_US`, `TECH_GROWTH` |
| `risk@desk.local` | RISK_COMPLIANCE | `RCOMPLIANCE` | Read-only UI |
| `admin@desk.local` | ADMIN | `ADMIN` | Full write access |

Unauthenticated API calls receive **401**; risk users receive **403** on trade mutations.

---

## Security & testing (dev)

Implemented for local desk use (not a production deployment guide):

- JWT in `HttpOnly` cookies, Argon2id passwords, RBAC + book scoping
- `performedBy` on async audit logs
- Helmet, CORS, rate limiting on the API
- Authenticated SSE with per-user connection cap

---

## Running tests

### Backend

```bash
cd backend
npm test                      # unit tests
npm run test:integration      # Postgres + Redis via Testcontainers (Docker required)
```

### Frontend

```bash
cd frontend
npm test                      # Vitest (unit + component tests)
npm run test:e2e              # Playwright — full stack must be running (e.g. docker-compose up)
```

**GitHub Actions CI is manual only** for this take-home repo (no runs on push/PR — avoids notification email). Run locally with the commands above, or trigger **Actions → CI (manual) → Run workflow** when you want a cloud check.

---

## Documentation

| Document | Description |
| --- | --- |
| [Backend architecture](docs/backend_technology_stack_architecture.md) | NestJS modules, Prisma, BullMQ audit queue, Redis pub/sub, SSE |
| [Frontend architecture](docs/frontend_technology_stack_architecture.md) | Next.js App Router, Zustand store, TanStack Table, SSE client |
| [Product requirements & backlog](docs/product_requirements_and_backlog.md) | Desk features, trade lifecycle, known gaps |
| [Security & testing plan](docs/security_testing_implementation_plan.md) | Auth/RBAC roadmap, test pyramid, dev implementation status |
| [Dev handoff](docs/dev_handoff.md) | Short state for new AI chats (`@docs/dev_handoff.md`) |

### Architecture (dev)

```mermaid
flowchart LR
  Browser["Browser :3000"]
  Next["Next.js proxy /api"]
  API["NestJS API :4000"]
  PG[(PostgreSQL)]
  Redis[(Redis)]
  Bull["BullMQ worker"]
  Browser -->|HTTP + SSE cookies| Next
  Next --> API
  API --> PG
  API --> Redis
  API -->|enqueue audit| Bull
  Bull --> PG
  Redis -->|pub/sub blotter:events| API
  API -->|SSE trade-update| Browser
```

Auth endpoints (`/api/auth/*`) and trade mutations run through the same proxy; the JWT session cookie is scoped to the UI origin.

---

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Redirect loop or 401 on the blotter | Sign in at `/login`; ensure `NEXT_PUBLIC_API_URL` is empty when using the Next proxy |
| `desk_users` / `performed_by` missing | `npx prisma migrate deploy` or `db push` in `backend/` |
| Integration tests fail | Docker running; retry `npm run test:integration` |
| E2E fails | Start Compose or local backend + frontend; then `cd frontend && npm run test:e2e` |

---

## Scope

This repository targets **development and learning** on a trading desk blotter. Production hardening (internal-only DB ports, Redis AUTH, secret managers) is documented in the security plan as **future reference** only (`docker-compose.prod.yml` is optional and not part of the default dev workflow).