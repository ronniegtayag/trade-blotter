# Broker Equity Trade Blotter

A real-time **Broker Equity Trade Blotter** built with **NestJS**, **Next.js (App Router)**, **PostgreSQL (Prisma)**, **BullMQ**, **Redis Pub/Sub**, and **Server-Sent Events (SSE)**.

---

## Project Structure

```text
trade-blotter/
├── docker-compose.yml        # Orchestrates PostgreSQL, Redis, Backend, and Frontend
├── .env.example              # Environment variable template
├── README.md                 # Startup & development instructions
├── database/
│   └── init.sql              # PostgreSQL initial database hook
├── backend/                  # NestJS + Fastify + Prisma + BullMQ + SSE API
└── frontend/                 # Next.js + Zustand + TanStack Table UI
```

---

## Option 1: Start Everything with Docker Compose (Recommended)

This is the fastest way to run PostgreSQL, Redis, the NestJS backend, and the Next.js frontend together with automatic healthchecks and database seeding.

### 1. Navigate to the Root Folder & Create `.env`
```bash
cd trade-blotter
cp .env.example .env
```
*(On Windows PowerShell, use `Copy-Item .env.example .env`.)*

### 2. Build and Start All Containers
```bash
docker-compose up --build
```
*(Add `-d` if you want to run the containers in the background: `docker-compose up --build -d`.)*

### 3. Access the Running Services
* **Frontend (Trade Blotter UI):** [http://localhost:3000](http://localhost:3000)
* **Backend API Base URL:** [http://localhost:4000/api/trades](http://localhost:4000/api/trades)
* **Backend Health Check:** [http://localhost:4000/health](http://localhost:4000/health)
* **Live SSE Stream:** [http://localhost:4000/api/trades/stream](http://localhost:4000/api/trades/stream)

### 4. Stop the Application
```bash
docker-compose down
```
*(To also reset database volumes and trigger a fresh 250-trade seed on next boot, run `docker-compose down -v`.)*

---

## Option 2: Run Backend and Frontend Locally (Without Docker for App Code)

If you want faster hot-reloading while developing, you can run PostgreSQL and Redis in Docker and start the NestJS backend and Next.js frontend directly on your machine.

### Step 1: Start PostgreSQL and Redis
From the `trade-blotter/` root folder:
```bash
docker-compose up -d postgres redis
```

### Step 2: Start the NestJS Backend (`backend/`)
Open a terminal and run:
```bash
cd backend
npm install

# Generate Prisma client and push schema to PostgreSQL
npx prisma generate
npx prisma migrate deploy
# or for local dev without migration history: npx prisma db push

# Set required environment variables (or load from root .env)
export PORT=4000
export DATABASE_URL="postgresql://blotter_user:blotter_pass@localhost:5432/trade_blotter?schema=public"
export REDIS_URL="redis://localhost:6379"
export CORS_ORIGIN="http://localhost:3000"
export JWT_SECRET="dev-only-change-me-32chars!!"

# Start NestJS in watch mode
npm run start:dev
```
*(On Windows PowerShell, set env vars using `$env:DATABASE_URL="..."` before `npm run start:dev`.)*

On startup, the backend automatically seeds **250 realistic equity trades** (`TRD-100001` to `TRD-100250`) if the `trades` table is empty.

### Step 3: Start the Next.js Frontend (`frontend/`)
Open a second terminal and run:
```bash
cd frontend
npm install

export NEXT_PUBLIC_API_URL="http://localhost:4000"

# Start Next.js development server
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. The UI proxies API calls through `/api/*` so JWT session cookies are issued on the same origin as the Next.js app.

### Desk authentication (development seeds)

After the first backend boot with an empty `desk_users` table, these accounts are created (password **`DeskPass123!`** for all):

| Email | Role | Trader code |
| --- | --- | --- |
| `trader@desk.local` | TRADER | `JSMITH` |
| `risk@desk.local` | RISK_COMPLIANCE (read-only) | `RCOMPLIANCE` |
| `admin@desk.local` | ADMIN | `ADMIN` |

---

## Running Tests

### Backend Tests (Vitest + Supertest)
```bash
cd backend
npm test
npm run test:integration   # requires Docker (Testcontainers)
```

### Frontend Tests (Vitest)
```bash
cd frontend
npm test
npm run test:e2e   # Playwright; start backend + DB first (or full docker-compose)
```