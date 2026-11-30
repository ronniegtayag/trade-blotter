# Security & Testing Implementation Plan

This document outlines a structured, production-aligned roadmap for hardening security and implementing automated testing across the **Equity Execution Blotter** (`NestJS` + `Next.js` + `PostgreSQL` + `Redis`).

**Project scope (current):** **Development / local desk only.** Part 1 Phase 4 infrastructure items aimed at production deployment (internal-only DB ports, Redis AUTH in compose, secret managers) are **reference / future** — not required to consider the dev plan complete. The default `docker-compose.yml` exposing Postgres and Redis on localhost is intentional for local debugging.

---

## Part 1: Security Implementation Plan

### Phase 1: Authentication & Trader Identity (JWT + HttpOnly Cookies)
Replace open, unauthenticated access with stateless JWT authentication backed by `HttpOnly`, `Secure`, and `SameSite=Strict` cookies (preventing token theft via XSS compared to `localStorage`).

1. **Database & Prisma Schema Updates (`backend/prisma/schema.prisma`)**
   * Add a `DeskUser` model:
     * `id` (`String`, UUID)
     * `email` (`String`, unique)
     * `traderCode` (`String`, unique, e.g., `JSMITH`)
     * `passwordHash` (`String`, hashed with `Argon2id`)
     * `role` (`DeskRole` enum: `TRADER`, `RISK_COMPLIANCE`, `ADMIN`)
     * `allowedBooks` (`String[]`, e.g., `["EQUITIES_US", "TECH_GROWTH"]`)
     * `isActive` (`Boolean`)
   * Add `performedBy` (`String`) to `TradeAuditLog` so every `CREATED`, `AMENDED`, and `CANCELLED` record ties to an authenticated user rather than a self-reported form string.
2. **Backend Auth Module (`backend/src/modules/auth/`)**
   * Implement `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me` using `@nestjs/jwt` and `argon2`.
   * Derive the `trader` field on `POST /api/trades` directly from `req.user.traderCode` on the server side so traders cannot spoof another trader's ID.
3. **Frontend Auth Flow (`frontend/src/features/auth/`)**
   * Add a Next.js middleware (`src/middleware.ts`) to redirect unauthenticated requests to `/login`.
   * Update `apiRequest` in `http-client.ts` with `credentials: 'include'` and handle `401 Unauthorized` responses by clearing local state and redirecting to `/login`.

---

### Phase 2: Role-Based Access Control (RBAC) & Book Scoping
Enforce institutional separation of duties using custom NestJS decorators and guards.

| Role | View Blotter & Audit | Book Trade (`POST`) | Amend Trade (`PATCH`) | Cancel Trade (`POST /cancel`) |
| :--- | :--- | :--- | :--- | :--- |
| **`TRADER`** | Allowed | Allowed (own `allowedBooks` only) | Allowed (own `allowedBooks` only) | Allowed (own `allowedBooks` only) |
| **`RISK_COMPLIANCE`** | Allowed (All books) | Denied (`403`) | Denied (`403`) | Denied (`403`) |
| **`ADMIN`** | Allowed (All books) | Allowed | Allowed | Allowed |

* **Backend Enforcement:**
  * Create a `@Roles(...)` metadata decorator and a global `RolesGuard` registered via `APP_GUARD`.
  * Enforce book-level authorization inside `TradesService` (`validateBookAccess(user, trade.book)`) before executing any write operation.
* **Frontend UX Alignment:**
  * In `TradeBlotterGrid.tsx` and `BlotterToolbar.tsx`, hide or disable **Book Trade**, **Amend**, and **Cancel** buttons when `user.role === 'RISK_COMPLIANCE'`.

---

### Phase 3: SSE Stream Security & Connection Governance
Because browser `EventSource` does not natively support custom `Authorization` headers, cookie-based authentication integrates seamlessly with SSE:
* Protect `GET /api/trades/stream` with the JWT cookie guard so unauthenticated clients cannot subscribe to `blotter:events`.
* Enforce per-user concurrent SSE connection caps in Redis (e.g., maximum 5 open browser tabs per `userId`) to prevent connection exhaustion.
* Apply role-based payload filtering if restricted viewer roles are introduced.

---

### Phase 4: API Edge Hardening, Secrets & Network Isolation
1. **HTTP Security Headers & CORS (`backend/src/main.ts`):**
   * Register `@fastify/helmet` to set `Content-Security-Policy`, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`.
   * Restrict CORS (`origin: env.CORS_ORIGIN`, `credentials: true`) instead of open wildcard origins.
2. **Rate Limiting (`@nestjs/throttler`):**
   * Apply global rate limits (e.g., `100 req/min` per IP/user) and stricter write limits (`30 req/min` on `POST`/`PATCH` trade mutations).
3. **Infrastructure & Secret Hygiene (`docker-compose.yml`):** *(production deployment only — **out of scope for dev-only**)*
   * Remove host port mappings (`5432:5432`, `6379:6379`) from `postgres` and `redis` in production Compose files so databases are reachable only over the internal Docker bridge network.
   * Enable Redis authentication (`requirepass`) and update `REDIS_URL`.
   * Maintain non-root `USER node` execution across all Dockerfiles and inject runtime secrets via secret managers (e.g., AWS Secrets Manager, Vault, GitHub Secrets) rather than committed `.env` files.
   * *Dev note:* Dockerfiles already run as `USER node`; dev secrets stay in local `.env` / `.env.example`.

---

## Part 2: Testing Implementation Plan

Organize testing into four layers following the testing pyramid so fast domain math runs in milliseconds while critical state transitions and SSE streams are verified end-to-end.

### Layer 1: Frontend Unit Tests (Vitest — Pure Business & Financial Math)
Target zero-dependency modules with deterministic inputs and boundary conditions.

* **Position & VWAP Math (`frontend/src/features/blotter/utils/position-math.spec.ts`):**
  * Net position calculation across mixed `BUY` and `SELL` tickets (`LONG` $> 0$, `SHORT` $< 0$, `FLAT` $= 0$).
  * Exclusion of `CANCELLED` trades from net quantity, VWAP, and gross notional totals.
  * Precision checks for fractional prices ($\text{Decimal}(14, 4)$) and division-by-zero safety when `buyQuantity === 0` or `sellQuantity === 0`.
* **Zod Validation Schemas (`trade.schema.spec.ts`):**
  * Reject negative or zero quantities, fractional share counts (e.g., `10.5`), negative prices, and empty symbols.
  * Verify automatic uppercase normalization (`"aapl"` $\rightarrow$ `"AAPL"`, `"jsmith"` $\rightarrow$ `"JSMITH"`).
* **Zustand Store & SSE Reducer (`use-blotter-store.spec.ts`):**
  * Verify `applyStreamEvent` deduplicates `TRADE_CREATED` events if the optimistic/REST response already inserted the `tradeId`.
  * Verify `TRADE_AMENDED` and `TRADE_CANCELLED` update the matching row in place and set `highlightedTradeIds[tradeId]`.

---

### Layer 2: Backend Service & State-Machine Unit Tests (Vitest / Jest + Mocks)
Test `TradesService`, `AuditProcessor`, and `RolesGuard` in isolation using mocked Prisma and BullMQ dependencies:
* **Create Trade:** Generates unique `tradeId`, persists `ACTIVE` status, enqueues a `CREATED` job to `trade-audit-queue`, and publishes `TRADE_CREATED` to `blotter:events`.
* **Amend Trade:** Updates allowed fields (`quantity`, `price`, `book`, `counterparty`), records a before/after diff in the BullMQ audit payload, and throws `ConflictException` (`409`) if `status === 'CANCELLED'`.
* **Cancel Trade:** Transitions `ACTIVE` $\rightarrow$ `CANCELLED`, enqueues a `CANCELLED` audit log, and throws `ConflictException` (`409`) if already `CANCELLED`.
* **RBAC & Book Guards:** Verify `RISK_COMPLIANCE` users receive `403 Forbidden` on mutation endpoints and `TRADER` users cannot mutate trades outside their `allowedBooks`.

---

### Layer 3: API & Infrastructure Integration Tests (Supertest + Testcontainers)
Spin up ephemeral PostgreSQL and Redis containers to validate infrastructure wiring:
* **Full Lifecycle & Audit Persistence:** Execute `POST /api/trades` $\rightarrow$ `PATCH /api/trades/:tradeId` $\rightarrow$ `POST /api/trades/:tradeId/cancel` $\rightarrow$ `GET /api/trades/:tradeId/audit`, asserting that the BullMQ worker asynchronously drains the queue and writes all 3 audit entries in chronological order.
* **Concurrency & Idempotency:** Fire two simultaneous `POST /api/trades/:tradeId/cancel` requests; assert one succeeds (`200`) and the second returns `409 Conflict` with only one `CANCELLED` audit log persisted.
* **SSE Fan-Out Latency:** Connect an HTTP stream client to `GET /api/trades/stream`, trigger a `POST /api/trades` mutation, and assert the `trade-update` event arrives within $< 500\text{ ms}$ with a matching `x-correlation-id`.

---

### Layer 4: Frontend Component & End-to-End Tests (Testing Library + Playwright)
1. **Component Tests (React Testing Library):**
   * `TradeBlotterGrid`: Verify `CANCELLED` rows render with strikethrough styling and disabled **Amend** / **Cancel** buttons.
   * `PositionSummary`: Verify clicking a ticker badge filters the grid and clicking again clears the filter.
2. **Playwright E2E Desk Scenarios (`e2e/blotter.spec.ts`):**
   * **Multi-Tab Real-Time Sync:** Open two authenticated browser contexts (`Trader A` and `Risk Viewer`). Book a trade in Context A and assert it appears in Context B with the row-flash highlight and updated Net Position/VWAP cards without a page reload.
   * **Audit Trail Verification:** Amend a trade's price, open the Audit Trail drawer, and assert the JSON diff displays the old and new prices along with `performedBy`.

---

## Part 3: Recommended Execution & CI/CD Roadmap

1. **Step 1 — Core Unit Tests:** Add Vitest unit tests for `position-math.ts`, Zod schemas, and `TradesService` state guards first for immediate regression safety.
2. **Step 2 — Auth & RBAC:** Implement `AuthModule` (JWT cookies + Argon2id) and `RolesGuard` with `performedBy` audit tracking.
3. **Step 3 — Edge & Infra Hardening:** Configure `@fastify/helmet`, strict CORS, `@nestjs/throttler`, and internal-only Docker network ports for Postgres and Redis.
4. **Step 4 — Automated CI Pipeline:** Configure GitHub Actions to run `lint` $\rightarrow$ `typecheck` $\rightarrow$ `unit tests` $\rightarrow$ `integration tests` $\rightarrow$ `docker build` on every pull request.

---

## Implementation status (as of plan execution)

| Area | Status |
| :--- | :--- |
| Phase 1–2 Auth & RBAC | **Done** |
| Phase 3 SSE auth + connection cap | **Done** |
| Phase 3 SSE role-based payload filter | **Deferred** (no restricted payload requirements yet) |
| Phase 4 Helmet / CORS / throttler | **Done** (application) |
| Phase 4 Prod compose (internal DB/Redis, Redis AUTH) | **N/A — dev-only** (`docker-compose.prod.yml` optional reference only) |
| Layer 1–2 unit tests | **Done** (incl. `TradesService`, `RolesGuard`, RTL components) |
| Layer 3 integration (lifecycle, cancel race, SSE latency) | **Done** |
| Layer 4 Playwright desk scenarios | **Done** |
| CI typecheck + unit + integration + docker build | **Optional / manual** — workflow exists (`workflow_dispatch` only; no push/PR for take-home dev) |