# Architecture

How ThinkInRed fits together: what each piece does, where it runs, and how code
gets from a commit to production. For what's built next, see [`ROADMAP.md`](../ROADMAP.md).

## The pieces

```
                ┌────────────────────────────── GitHub ──────────────────────────────┐
                │  push / PR ──► GitHub Actions CI: lint · types · Jest · migrations │
                │                · drift check · seed · audit · Docker image boots   │
                └───────────────┬───────────────────────────────────┬────────────────┘
                                │ main, checks pass                 │ every commit
                                ▼                                   ▼
 Browser ──── HTTPS ────►  Vercel: React SPA            Render: NestJS API (Docker)
    │                     (static files, CDN)  ◄─ JSON ─►  /products /auth /users ...
    │                                                           │
    └─────────────── fetch(VITE_API_URL) ──────────────────────►│
                                                                ├──► Neon: PostgreSQL
                                                                ├──► Stripe (Phase 2)
                                                                ├──► R2: photos (Phase 4)
                                                                └──► Email (Phase 4)
```

| Piece | What it is | Where it lives | Where it runs |
|---|---|---|---|
| **Frontend** | React 19 single-page app: storefront, sell page, admin. Talks to the API only through `fetch`. | `frontend/` | Vercel (static hosting + CDN) |
| **Backend (API)** | NestJS app: validates input, enforces who may do what, owns all business rules (search, listings, later orders and payments). | `ecommerce-main/` | Render, as a Docker container |
| **Database** | PostgreSQL: users, admins, products, images, later orders. The schema changes only through migrations. | `ecommerce-main/src/migrations/` | Neon (managed Postgres) |
| **CI** | Checks every push and PR so broken code can't reach `main` unnoticed. | `.github/workflows/ci.yml` | GitHub Actions |
| **CD** | Deploys `main` automatically: Render after CI passes, Vercel on every commit. | `render.yaml`, `frontend/vercel.json` | Render, Vercel |
| **Local dev services** | Postgres in Docker, and optionally the production API image. | `docker-compose.yml` | Your machine |

### Why this split

- **Frontend and API are separate deployments.** The frontend is static files, so a CDN serves it
  fast and nearly free. The API needs a running process and a database connection.
- **The API runs in a container, not as serverless functions.** A marketplace soon needs things
  serverless handles badly: live buyer/seller messages (WebSockets), background jobs (emails,
  Stripe retries), and a steady pool of database connections. A container does all three, and the
  same `Dockerfile` runs locally, in CI and on Render, so "works on my machine" carries over.
- **Postgres is managed.** Neon handles backups, upgrades and connection pooling. Moving to another
  Postgres host only means changing `DATABASE_URL`.

## Request flow: searching the shop

1. The browser loads the SPA from Vercel. The shop page reads filters from the URL
   (`?condition=used&min_ram=16`).
2. React Query calls `GET {VITE_API_URL}/products/search?...` on Render.
3. NestJS's `ValidationPipe` checks the query against `SearchProductsQueryDto` and rejects bad input with a 400.
4. `ProductsService` builds one SQL query (`product-search.ts`) and runs it on Neon.
5. The API returns `{ items, total, page, limit }`. The page renders cards and pagination.

Writes such as creating a listing work the same way, plus a JWT (`Authorization: Bearer …`) that
`JwtAuthGuard` checks before the service decides whether this user may change this product.

## Environments

| | Local | CI | Production |
|---|---|---|---|
| Frontend | `npm run dev` (Vite, :5173) | `npm run build` | Vercel |
| API | `npm run start:dev` (watch mode) | Jest + Docker image smoke test | Render (Docker) |
| Database | Local Postgres or `docker compose up -d` | Postgres service container | Neon |
| Schema | `synchronize` + migrations on startup | Migrations on an empty DB, then a drift check | Migrations on startup (`DB_MIGRATIONS_RUN=true`) |

### Why CI checks for schema drift

In development TypeORM's `synchronize` changes the database to match the entities on its own, so a
missing or wrong migration goes unnoticed locally. Production only runs migrations. CI runs the
migrations on an empty database and then `typeorm migration:generate --check`, which fails if the
entities expect anything the migrations didn't create. **If it fails, write a migration for the change.**

## Commit to production

1. Push a branch and open a PR. CI runs three jobs: **Backend**, **Frontend**, **API Docker image**.
   Vercel posts a preview URL for the frontend.
2. Merge to `main`. CI runs again on `main`.
3. **Render** waits for the checks to pass (`autoDeployTrigger: checksPass`), builds the Dockerfile,
   starts the container, runs pending migrations, and switches traffic once `/health` answers.
   If `/health` never comes up, the old version keeps serving.
4. **Vercel** builds and publishes the frontend from the same commit.

## What gets added later

| When | Piece | Why |
|---|---|---|
| Phase 2 | Stripe Checkout + webhooks, Stripe Connect | Payments and paying sellers |
| Phase 3 | WebSocket gateway on the API | Buyer/seller messages |
| Phase 4 | Cloudflare R2 (or S3) | Photos out of Postgres `bytea`; cheaper and served from a CDN |
| Phase 4 | Background worker (second Render service) + a queue | Emails and Stripe events without slowing requests |
| Phase 4 | Transactional email (e.g. Resend, Postmark) | Order confirmations, sold/shipped notices |
| Later | Error tracking (e.g. Sentry) and uptime checks | Finding out about failures before users do |
