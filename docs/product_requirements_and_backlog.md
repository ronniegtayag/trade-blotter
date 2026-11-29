# Product Requirements Document (PRD) & Product Backlog
**Project:** Broker Equity Trade Blotter  
**Tech Stack:** TypeScript, React (Next.js App Router), Node.js (NestJS), PostgreSQL + Prisma, Server-Sent Events (SSE), Docker  
**Target Build Scope:** 8–15 Hours (~10h Planned, minimal scope that still covers every Must Have)

---

## 1. Product Vision & Objectives
Build a real-time **Broker Equity Trade Blotter** web application enabling sales and trading desks to view, book, amend, and cancel intraday equity trades with live multi-client synchronization, strict financial data validation, and a complete audit trail.

The build deliberately takes the **simplest design that meets every requirement**: a single NestJS process, a single PostgreSQL database, and no message broker or cache. Scaling concerns are documented as trade-offs in the README rather than built.

### Target Personas
* **Execution / Sales Trader:** Needs real-time visibility into intraday trade flow, rapid trade booking, immediate amendment/cancellation controls, and live net position tracking per symbol.
* **Desk Supervisor / Middle Office:** Needs an immutable audit trail of trade amendments/cancellations and accurate notional exposure summaries.
* **Technical Evaluator:** Needs effortless single-command local execution (`docker-compose up --build`), clean TypeScript contracts, solid test coverage, and transparent engineering/AI usage documentation.

---

## 2. Canonical Domain Model

```typescript
export type TradeSide = "BUY" | "SELL";
export type TradeStatus = "ACTIVE" | "CANCELLED";

export interface Trade {
  tradeId: string;          // e.g., "TRD-100001" (generated from a Postgres sequence)
  symbol: string;           // e.g., "AAPL"
  side: TradeSide;          // "BUY" | "SELL"
  quantity: number;         // Positive integer (> 0)
  price: string;            // Positive decimal serialized as a string, e.g., "187.2500" (exact NUMERIC(14,4))
  trader: string;           // e.g., "JSMITH"
  book: string;             // e.g., "EQUITIES_UK"
  counterparty: string;     // e.g., "Goldman Sachs"
  tradeTimestamp: string;   // ISO 8601 UTC timestamp
  status: TradeStatus;      // "ACTIVE" | "CANCELLED"
}

export type AuditAction = "CREATED" | "AMENDED" | "CANCELLED";

export interface TradeAuditLog {
  id: string;
  tradeId: string;
  action: AuditAction;
  // AMENDED: only the fields that changed, e.g. { price: { old: "187.2500", new: "188.0000" } }
  // CREATED / CANCELLED: null
  changes: Record<string, { old: unknown; new: unknown }> | null;
  performedAt: string;      // ISO 8601 UTC timestamp
}

// Payload of every SSE message on GET /api/trades/stream
export type TradeEvent =
  | { type: "TRADE_CREATED" | "TRADE_AMENDED" | "TRADE_CANCELLED"; trade: Trade }
  | { type: "HEARTBEAT" };
```

> **Price serialization:** Prices are always sent over JSON as strings so no precision is lost between PostgreSQL and the browser. The UI parses them with `Number()` only for display and summary math.

---

## 3. Functional Requirements (FR)

* **FR-01 — Automated Startup Seeding:** On backend boot, if the `trades` table contains zero records, automatically seed **250 randomized, realistic equity trades** (`TRD-100001` through `TRD-100250`) matching the canonical schema (~85% `ACTIVE`, ~15% `CANCELLED`). Seeded `tradeTimestamp` values fall **earlier today (UTC)**. Each seeded trade gets a `CREATED` audit entry, and each seeded cancelled trade also gets a `CANCELLED` entry. Subsequent restarts must be idempotent and never duplicate seed rows.
* **FR-02 — Trade Blotter Grid:** Render all trades in a responsive table displaying `tradeId`, `tradeTimestamp`, `symbol`, `side`, `quantity`, `price`, derived `notionalValue` (`quantity * price`), `trader`, `book`, `counterparty`, `status`, and row-level action triggers (`Amend`, `Cancel`).
* **FR-03 — Sorting, Filtering & Manual Refresh (client-side):**
  * `GET /api/trades` returns **all** trades (no pagination, no server-side filters). Sorting and filtering happen in the browser.
  * **Single-column** sorting on `tradeTimestamp` (default newest first), `symbol`, `quantity`, `price`, `notionalValue`, and `trader`.
  * Multi-facet filtering: `status` pills (`ALL`, `ACTIVE`, `CANCELLED`), `side` pills (`ALL`, `BUY`, `SELL`), `book` selector (options derived from the loaded trades), and instant search across `tradeId`, `symbol`, `trader`, and `counterparty`.
  * Manual **Refresh** button re-fetching clean state from `GET /api/trades` alongside a live stream status indicator (`LIVE` / `RECONNECTING`).
* **FR-04 — Create Trade:** Provide a trade booking modal with client- and server-side validation:
  * `symbol`: Required uppercase ticker (`1–10` alphanumeric characters).
  * `side`: Required enum (`BUY` or `SELL`).
  * `quantity`: Required positive integer (`> 0`).
  * `price`: Required positive decimal (`> 0`, at most 4 decimal places, fits `NUMERIC(14,4)`).
  * `trader`, `book`, `counterparty`: Required non-empty strings.
  * Backend generates `tradeId` from a Postgres sequence (`TRD-` + next value), sets current UTC `tradeTimestamp`, and initial `status = "ACTIVE"`.
* **FR-05 — Amend Trade:** Allow updating mutable fields (`quantity`, `price`, `book`, `counterparty`) on `ACTIVE` trades. Reject any amendment attempt on `CANCELLED` trades with `HTTP 409 Conflict`. Unknown `tradeId` returns `404`.
* **FR-06 — Cancel Trade:** Provide a confirmation-guarded cancellation workflow that transitions `status` from `ACTIVE` to `CANCELLED` without deleting the record from persistence. Cancelling an already-cancelled trade returns `409`.
* **FR-07 — Real-Time Multi-Client Synchronization:** Broadcast `TRADE_CREATED`, `TRADE_AMENDED`, and `TRADE_CANCELLED` events via Server-Sent Events (`GET /api/trades/stream`) so all connected browser sessions update automatically without a page reload. The server sends a `HEARTBEAT` event every 15 seconds. When the browser reconnects after a drop, the client automatically re-fetches `GET /api/trades` so no events are missed.
* **FR-08 — Net Position & Aggregate P&L Summary (Bonus):** Group all `ACTIVE` trades by `symbol` and display:
  * **Net Quantity** = `SUM(BUY qty) − SUM(SELL qty)`
  * **Buy VWAP** = `SUM(BUY qty × price) / SUM(BUY qty)` and **Sell VWAP** = `SUM(SELL qty × price) / SUM(SELL qty)` (shown as `—` when there are no trades on that side)
  * **Gross Notional** = `SUM(qty × price)` across both sides
  * **Mark** = price of the most recent `ACTIVE` trade for that symbol (latest `tradeTimestamp`, ties broken by highest `tradeId`)
  * **Mark-to-Market P&L** = `(SELL notional − BUY notional) + Net Quantity × Mark`
* **FR-09 — Trade Amendment Audit Trail (Bonus):** Persist an immutable log (`CREATED`, `AMENDED` with exact before/after field diffs, `CANCELLED`) for every trade mutation, written **in the same database transaction** as the mutation. Accessible via a slide-over drawer when clicking any blotter row.

---

## 4. Non-Functional Requirements (NFR)

* **NFR-01 — End-to-End Type Safety:** Strict TypeScript (`"strict": true`) across frontend and backend, backed by `Zod` runtime validation at all API boundaries (request bodies and path params).
* **NFR-02 — Financial Precision:** Store prices using `NUMERIC(14, 4)` (Prisma `@db.Decimal(14, 4)`) in PostgreSQL and serialize them as strings in JSON to avoid IEEE 754 floating-point drift.
* **NFR-03 — OS-Agnostic Execution:** Run cleanly on Windows, macOS, and Linux via `docker-compose.yml` as well as standard Node.js local scripts (`npm run dev` against a local or Dockerized Postgres).
* **NFR-04 — Automated Testing:** Include unit and integration tests (`Vitest`) covering validation rules, position/P&L calculations, CRUD endpoints, and cancelled-trade guardrails.
* **NFR-05 — Engineering & AI Documentation:** Deliver `README.md`, `AI_USAGE_REPORT.md`, and `PROMPT_LOG.md` explaining architectural choices, assumptions, trade-offs, and AI-assisted workflows.

---

## 5. Prioritized Product Backlog

| ID | Epic | Backlog Item / User Story | Priority | Est. | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PB-01** | Foundation | **Project Scaffolding & Docker Environment**<br>Initialize `frontend/`, `backend/`, and `docker-compose.yml` with PostgreSQL 16 and strict TypeScript configs. Backend runs `prisma migrate deploy` before start; CORS allows the frontend origin; `NEXT_PUBLIC_API_URL` is passed to the frontend build. | Must Have | 1.0h | `docker-compose up --build` starts DB, backend, and frontend with zero manual setup on Win/Mac/Linux; `GET /health` returns `200`. |
| **PB-02** | Persistence | **Database Schema & Idempotent Seeder**<br>Create `trades` and `trade_audit_logs` tables plus the `trade_id_seq` sequence; seed 250 realistic trades (`TRD-100001`+) with audit entries on empty boot. | Must Have | 1.0h | First boot inserts 250 valid trades (~85% `ACTIVE`, ~15% `CANCELLED`) timestamped today; restart leaves count at 250. |
| **PB-03** | Backend API | **Read Endpoints (`GET /api/trades`, `GET /api/trades/:id`)**<br>Return all trades newest-first; return a single trade by ID. | Must Have | 0.5h | List returns `200` with typed JSON array (prices as strings); unknown ID returns `404`. |
| **PB-04** | Backend API | **Create Trade & Validation (`POST /api/trades`)**<br>Validate payload via Zod, insert trade + `CREATED` audit log in one transaction, publish `TRADE_CREATED`. | Must Have | 0.75h | Valid payload returns `201` with `TRD-XXXXXX` ID; `quantity <= 0`, `price <= 0`, or blank `trader` returns `400` with field errors. |
| **PB-05** | Backend API | **Amend & Cancel Endpoints (`PATCH /api/trades/:id` & `POST /api/trades/:id/cancel`)**<br>Update `ACTIVE` trades and write the field diff in the same transaction; transition `ACTIVE` → `CANCELLED`; block changes on cancelled trades. | Must Have | 1.0h | Amending `ACTIVE` returns `200` and writes an `AMENDED` diff; amending or re-cancelling a `CANCELLED` trade returns `409`; unknown ID returns `404`. |
| **PB-06** | Real-Time | **SSE Event Broadcaster (`GET /api/trades/stream`)**<br>NestJS `@Sse()` endpoint fed by an in-process RxJS `Subject`; publish after the DB transaction commits. | Must Have | 0.5h | Connected SSE clients receive the JSON event within 200ms of any mutation; `HEARTBEAT` every 15s keeps the connection open. |
| **PB-07** | Frontend UI | **Trade Blotter Grid (`TanStack Table`)**<br>Display all trades with single-column sorting, search, status/side/book filters, connection badge, and manual refresh button. | Must Have | 1.5h | Renders 250+ rows smoothly; filters and sort apply instantly in the browser; Refresh syncs API state. |
| **PB-08** | Frontend UI | **Create, Amend & Cancel Modals + Live Sync**<br>Wire forms to the backend API and subscribe the Zustand store to the SSE stream with row highlight flashes and refetch on reconnect. | Must Have | 1.5h | Creating/amending/cancelling in Tab A updates Tab B without reload; cancelled rows disable actions; `400`/`409` errors show as toasts or field errors. |
| **PB-09** | Desk Analytics | **Net Position & P&L Summary Strip (Bonus)**<br>Compute and display per-symbol Net Quantity, Buy/Sell VWAP, Gross Notional, Mark, and MTM P&L from `ACTIVE` trades (formulas in FR-08). | Should Have | 0.5h | Cancelling or amending a trade updates the symbol cards in real time. |
| **PB-10** | Compliance | **Trade Audit Trail Drawer (Bonus)**<br>`GET /api/trades/:id/audit` plus a slide-over drawer showing creation, amendment diffs, and cancellation history for any clicked trade. | Should Have | 0.5h | Clicking any row opens a chronological timeline showing exact `old → new` field changes. |
| **PB-11** | Quality & Docs | **Automated Tests & Deliverable Docs**<br>Write Vitest unit/integration tests and complete `README.md`, `AI_USAGE_REPORT.md`, and `PROMPT_LOG.md`. | Must Have | 1.5h | `npm test` passes validation, position math, and API tests; all required markdown files are complete. |

**Totals:** Must Have 9.25h · Should Have 1.0h · **Planned 10.25h** (down from 13h) (leaves buffer inside the 8–15h window).

---

## 6. Assumptions & Deliberate Simplifications

These are stated in the README so the evaluator sees them as choices, not omissions.

* **Single backend instance.** SSE fan-out uses an in-process RxJS `Subject`. To run multiple backend instances you would add Redis Pub/Sub (or Postgres `LISTEN/NOTIFY`) between instances. No BullMQ, Redis, or cache is used.
* **Synchronous audit log.** Audit entries are written in the same Prisma transaction as the trade change, so a trade can never change without its audit entry.
* **No authentication.** There is no user identity, so the audit log has no `performedBy` field.
* **No optimistic locking.** Concurrent amends of the same trade are last-write-wins. The `ACTIVE`-only rule is still enforced atomically.
* **No pagination or server-side filtering.** The dataset is a few hundred rows, so the client loads everything and filters/sorts locally. No row virtualization.
* **Mark price** for P&L is the last `ACTIVE` trade price per symbol; there is no market data feed.
* **Plain NestJS `Logger`.** No structured logging or correlation-ID tracing.
* **Seed data** is regenerated only when the `trades` table is empty; to reseed, run `docker-compose down -v`.
