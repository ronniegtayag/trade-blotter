# Frontend Technology Requirements & Architecture

**Project:** Broker Equity Trade Blotter  
**Architecture Style:** Feature-Domain Modular Architecture (Next.js App Router + TypeScript)  
**Real-Time Strategy:** REST Mutations + Native Browser `EventSource` (SSE) + Zustand Store, client-side filtering & sorting  

---

## 1. Locked Frontend Technology Stack

| Layer / Responsibility | Selected Technology | Role & Justification |
| :--- | :--- | :--- |
| **Framework & Router** | **Next.js (App Router)** | Structured TypeScript routing and layout. The blotter page is a single client component (`"use client"`) because all its data is live. |
| **UI Library & Language** | **React + TypeScript** (`strict: true`) | Mandatory per exercise specification; strict contracts for `Trade`, `TradeAuditLog`, and `TradeEvent`. |
| **Client State Management** | **Zustand** | Holds trades (keyed by `tradeId`), filter state, SSE connection status, and short-lived row highlights. |
| **Data Grid** | **TanStack Table** (`@tanstack/react-table`) | Single-column sorting (`enableMultiSort: false`) over a few hundred rows. No virtualization. |
| **Real-Time Client** | **Native `EventSource` (SSE)** | Subscribes to `GET /api/trades/stream`; the browser reconnects automatically, and the store refetches on every (re)connect. |
| **Forms & Validation** | **React Hook Form + Zod** (`@hookform/resolvers`) | Client-side rules (`quantity > 0`, `price > 0`, required `trader`, `symbol`, `book`, `counterparty`) mirroring the backend schemas. |
| **Styling, Modals & Icons** | **Tailwind CSS + shadcn/ui (Radix) + Lucide React** | Accessible dialogs, confirmation dialog, slide-over audit drawer (`Sheet`), badges, and `tabular-nums` for figures. |
| **Notifications** | **Sonner** | Toasts for create/amend/cancel success, validation and `409` conflict errors, and stream status changes. |
| **HTTP Client** | **Typed `fetch` wrapper** | Small helper that prefixes `NEXT_PUBLIC_API_URL`, parses JSON, and throws an `ApiError { status, body }` on non-2xx. |
| **Testing** | **Vitest** | Unit-tests position math, client-side filtering, and the store's SSE event reducer. |

**Removed from the earlier draft:** `@tanstack/react-virtual`, `x-correlation-id` headers, and React Testing Library component tests.

---

## 2. Explicit Frontend Architectural Decisions & Guardrails

* **Single Source of Truth in Zustand:** SSE events (`TRADE_CREATED`, `TRADE_AMENDED`, `TRADE_CANCELLED`) **upsert** the trade by `tradeId`, so applying the same event twice (or the API response plus its own SSE echo) is harmless. Each upserted `tradeId` is highlighted for ~1.5s. `HEARTBEAT` events are ignored.
* **Connect, Then Fetch:** On mount the store opens the `EventSource` first. Its `onopen` handler sets status to `LIVE` and calls `fetchTrades()` (`GET /api/trades`). Because `onopen` also fires after every automatic reconnect, this one rule covers both the initial load and recovery from missed events. `onerror` sets status to `RECONNECTING`.
* **Authoritative Refresh:** The **Refresh** button calls the same `fetchTrades()` and replaces the store contents.
* **Client-Side Filtering & Sorting:** A pure `filterTrades(trades, filters)` function applies status, side, book, and search (`tradeId`, `symbol`, `trader`, `counterparty`, case-insensitive) before rows reach TanStack Table. TanStack handles single-column sorting; default is `tradeTimestamp` descending. `notionalValue` is an `accessorFn` column so it sorts numerically.
* **Book Options Derived from Data:** The book selector lists the distinct `book` values of the loaded trades. The trade form's `book` field is a text input with those values as suggestions (`<datalist>`).
* **Prices Are Strings:** `Trade.price` arrives as a string (e.g. `"187.2500"`). The UI uses `Number(price)` only for display, `notionalValue`, and summary math, and formats with `Intl.NumberFormat`. Forms send `price` as a string. Float rounding in derived display values is an accepted trade-off at this data size.
* **Cancelled Trade Guardrails in UI:** `CANCELLED` rows stay visible (muted), are excluded from Net Position/P&L, and have Amend/Cancel disabled (mirroring the backend `409`). If a `409` still happens (another tab cancelled first), show a toast and let the SSE event update the row.
* **Pure Analytics Selectors:** `position-math.ts` computes, per symbol over `ACTIVE` trades: Net Quantity, Buy VWAP, Sell VWAP, Gross Notional, Mark (last `ACTIVE` trade price by `tradeTimestamp`, ties by highest `tradeId`), and MTM P&L = `(SELL notional − BUY notional) + netQty × mark`.
* **Environment:** `NEXT_PUBLIC_API_URL` is the **browser-reachable** backend URL (`http://localhost:4000` under Docker Compose, not `http://backend:4000`). Next.js inlines `NEXT_PUBLIC_*` at **build time**, so Docker Compose must pass it as a build arg (`build.args`) and the Dockerfile must declare `ARG NEXT_PUBLIC_API_URL` before `next build`. `env.ts` just exports it with a `http://localhost:4000` default.

---

## 3. Feature-Domain Folder Structure (`frontend/src`)

```text
frontend/
├── Dockerfile                          # ARG NEXT_PUBLIC_API_URL before `next build`
├── package.json
├── tsconfig.json
└── src/
    ├── app/
    │   ├── layout.tsx                      # Root layout, fonts, Sonner <Toaster />
    │   └── page.tsx                        # "use client" blotter page assembling sections
    ├── core/
    │   ├── api/
    │   │   └── http-client.ts              # Typed fetch wrapper + ApiError
    │   └── config/
    │       └── env.ts                      # NEXT_PUBLIC_API_URL with default
    └── features/
        └── blotter/
            ├── types/
            │   └── trade.types.ts          # Trade, TradeAuditLog, TradeEvent, filter types
            ├── schemas/
            │   └── trade.schema.ts         # Zod schemas for Create & Amend forms
            ├── api/
            │   └── trades.api.ts           # getTrades, createTrade, amendTrade, cancelTrade, getAudit
            ├── store/
            │   └── use-blotter-store.ts    # Zustand store, applyEvent reducer, EventSource lifecycle
            ├── utils/
            │   ├── filter-trades.ts        # Client-side status/side/book/search filter
            │   └── position-math.ts        # Net position, Buy/Sell VWAP, mark & MTM P&L
            ├── components/
            │   ├── BlotterToolbar.tsx      # Search, status/side/book filters, Refresh, New Trade, stream badge
            │   ├── TradeBlotterGrid.tsx    # TanStack Table + row highlight + row actions
            │   ├── TradeFormModal.tsx      # Create & Amend trade modal
            │   ├── CancelTradeDialog.tsx   # Confirmation dialog for ACTIVE -> CANCELLED
            │   ├── PositionSummary.tsx     # Per-symbol position & P&L cards (Bonus)
            │   └── AuditTrailDrawer.tsx    # Slide-over audit history drawer (Bonus)
            └── __tests__/
                ├── blotter-store.spec.ts   # applyEvent upsert, cancel, heartbeat ignored
                ├── filter-trades.spec.ts
                └── position-math.spec.ts   # net qty, VWAPs, mark, MTM P&L, cancelled excluded
```

---

## 4. Component Boundaries & Responsibilities

* **`app/page.tsx`:** Starts the store's stream subscription on mount (and closes it on unmount); renders the toolbar, summary strip, grid, modals, and audit drawer.
* **`BlotterToolbar.tsx`:** Search input, `ALL` / `ACTIVE` / `CANCELLED` status pills, `ALL` / `BUY` / `SELL` side pills, book selector (derived from loaded trades), **Refresh**, **New Trade**, and the `LIVE` / `RECONNECTING` badge.
* **`TradeBlotterGrid.tsx`:** Renders columns (`tradeId`, `tradeTimestamp`, `symbol`, `side`, `quantity`, `price`, derived `notionalValue`, `trader`, `book`, `counterparty`, `status`, row actions) with single-column sorting. Clicking a row (outside the action buttons) opens the audit drawer.
* **`TradeFormModal.tsx`:** **Create Trade** (`POST /api/trades`, all fields) and **Amend Trade** (`PATCH /api/trades/:id`, only `quantity`, `price`, `book`, `counterparty`) with React Hook Form + Zod. Maps backend `400` field errors onto the form.
* **`CancelTradeDialog.tsx`:** Confirms and calls `POST /api/trades/:id/cancel` for `ACTIVE` trades; shows a toast on `409`.
* **`PositionSummary.tsx` (Bonus):** Cards per symbol: Net Qty, Buy VWAP, Sell VWAP, Gross Notional, Mark, MTM P&L (green/red). Recomputed from the store on every change.
* **`AuditTrailDrawer.tsx` (Bonus):** Fetches `GET /api/trades/:id/audit` when opened and shows `CREATED`, `AMENDED` (`field: old → new`), and `CANCELLED` entries in time order.
