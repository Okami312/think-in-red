# ThinkInRed

**A storefront for pre-owned ThinkPad and ThinkCentre gear from 2010–2020.**
It's a full-stack portfolio project: a NestJS + PostgreSQL API, and a React storefront with an admin panel and scroll-driven animation.

![ThinkInRed home page](docs/screenshots/home.webp)

> ThinkInRed is a portfolio project, not a real shop. It is not affiliated with or endorsed by Lenovo.
> Prices are estimates of typical used prices on eBay.de, and specs are illustrative.

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Architecture](docs/ARCHITECTURE.md)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [API](#api)
- [CI](#ci)
- [Deployment](#deployment)
- [Credits & legal](#credits--legal)

## Features

**Storefront**
- **Scroll-story home page:**
  - a hero headline that animates in letter by letter;
  - a ticker of model names;
  - a pinned section where scrolling moves the category cards sideways;
  - a fixed product spotlight whose specs reveal as you scroll;
  - a 2010–2020 timeline built from the catalog;
  - a closing wordmark that fills with red as you scroll.
- **Catalog:** six categories (Laptops, Desktops, Monitors, Keyboards, Mice, Bags), each with its own accent colour.
  - **Search** covers names and specs, for example "Quadro" or "7-row".
  - **Filters and sorting** are kept in the URL, so filtered views can be shared.
- **Product pages:** a photo gallery, a spec sheet, stock status, and related products.
- **Cart:** stored in the browser, with an undo for destructive actions.
- **Themes and layout:** dark theme by default with a light theme, and a responsive layout down to phone widths.

**Admin panel** (`/admin`)
- **Sign-in:** JWT-based admin login.
- **Product list:** stats, search and a category filter.
- **Product form:** a create/edit form validated with Zod, with:
  - a date picker for the sale period;
  - image and gallery URL fields with a live preview;
  - a spec-sheet editor whose rows can be reordered;
  - a "featured" toggle.
- **Delete:** soft delete with a confirmation dialog.

**Quality details**
- **Reduced motion:** honours `prefers-reduced-motion`. Smooth scrolling, the ticker and all movement turn off, and only fades remain.
- **Keyboard access:** a skip link, visible focus rings and labelled icon buttons.
- **Validation:** applied on both sides, with Zod in the browser and `class-validator` DTOs in the API.
- **Code splitting:** the admin pages load only when opened, so shoppers never download them.

## Screenshots

| Categories (pinned, horizontal scroll) | The decade timeline |
| --- | --- |
| ![Category section](docs/screenshots/categories.webp) | ![Timeline section](docs/screenshots/timeline.webp) |

| Shop | Product page with gallery |
| --- | --- |
| ![Shop page](docs/screenshots/shop.webp) | ![Product page](docs/screenshots/product.webp) |

| Admin panel | Mobile |
| --- | --- |
| ![Admin panel](docs/screenshots/admin.webp) | <img src="docs/screenshots/mobile.webp" alt="Mobile home page" width="280"> |

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query |
| UI | Tailwind CSS v4, shadcn/ui (Radix), lucide-react, IBM Plex Sans & Mono |
| Motion | Motion (`motion/react`), Lenis smooth scroll, GSAP SplitText (React Bits) |
| Forms | react-hook-form + Zod |
| Backend | NestJS 11, TypeORM, class-validator, JWT auth, bcrypt |
| Database | PostgreSQL (migrations + a seed script for the demo catalog) |
| Testing | Jest: API unit + HTTP tests (supertest, in-memory repos); frontend with React Testing Library (SWC transform) |

## Project structure

```
.
├── ecommerce-main/          # NestJS API
│   └── src/
│       ├── auth/            # login, JWT guard
│       ├── products/        # entity, DTOs, service, controller, categories
│       ├── migrations/      # schema + admin seed
│       └── seed/            # demo catalog (npm run seed)
├── frontend/                # React storefront + admin
│   ├── public/products/     # product photos (WebP)
│   └── src/
│       ├── components/home/ # scroll-story sections
│       ├── components/ui/   # shadcn/ui components
│       ├── lib/             # API client, auth, cart, categories, formatting
│       └── pages/           # routes
├── docs/
│   ├── ARCHITECTURE.md      # how the pieces fit together, hosting, CI/CD
│   └── screenshots/         # images used in this README
├── .github/workflows/ci.yml # CI: lint, types, Jest, migrations, Docker image
├── docker-compose.yml       # local Postgres (+ the API image with --profile api)
├── render.yaml              # Render Blueprint for the API
└── ecommerce.json           # Postman collection
```

## Getting started

**Prerequisites:** Node.js 22+ (CI uses the version in `.nvmrc`), npm, and either Docker or PostgreSQL 14+.

### 1. Database

With Docker:

```bash
docker compose up -d   # Postgres 17 on :5432 with the .env.example credentials
```

Port 5432 already taken by a local Postgres? Run `POSTGRES_PORT=5433 docker compose up -d` and set
`DB_PORT=5433` in `ecommerce-main/.env`.

Or with a local Postgres:

```bash
createdb ecommerce   # default credentials: postgres / postgres
```

### 2. API

```bash
cd ecommerce-main
cp .env.example .env      # set JWT_SECRET (e.g. openssl rand -hex 32)
npm install
npm run start:dev         # http://localhost:3000, creates tables and seeds the admin
npm run seed              # in another terminal: loads the demo catalog (37 products)
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:3000
npm install
npm run dev               # http://localhost:5173
```

**Admin:** open <http://localhost:5173/admin> and sign in with `admin@example.com` / `admin123`.
These are local defaults only. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first run in any shared environment.

## Scripts

| Where | Command | What it does |
| --- | --- | --- |
| `ecommerce-main` | `npm run start:dev` | API in watch mode |
| | `npm run migration:run` | Apply database migrations (use this in production) |
| | `npm run seed` | Load the demo catalog if the products table is empty |
| | `npm run seed -- --reset` | **Delete all products**, then reload the catalog |
| | `npm test` | Unit + HTTP tests (no database needed) |
| `frontend` | `npm run dev` | Dev server |
| | `npm run build` | Typecheck + production build |
| | `npm run lint` | Lint (oxlint) |
| | `npm test` | Jest + React Testing Library |
| | `npm run test:coverage` | Tests with a coverage report |

## API

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | | `{ email, password }` → `{ access_token, admin }` |
| `GET` | `/products?category=laptops` | | All products; `category` is optional |
| `GET` | `/products/search` | | Shop search, paginated → `{ items, total, page, limit }`. Filters: `q`, `category`, `condition` (comma list), `model`, `seller_id`, `min_price`, `max_price`, `min_ram`, `min_storage`, `min_battery`, `keyboard_layout`. Also `sort` (`featured`, `newest`, `price_asc`, `price_desc`), `page`, `limit` (max 60) |
| `GET` | `/products/facets?category=laptops` | | `{ models }` for the model filter |
| `GET` | `/products/:id` | | |
| `POST` | `/products` | JWT | Create |
| `PUT` | `/products/:id` | JWT | Partial update; `null` clears dates and images |
| `DELETE` | `/products/:id` | JWT | Soft delete |
| `GET` | `/users/:id` | | Public seller profile: `{ id, name, member_since, listings }` |

**Products** have `name`, `category`, `description`, `price`, `currency`, `available_quantity`,
the sale dates `sold_from` and `sold_to`, `image_url`, `gallery[]`, `specs[{ label, value }]` and `featured`.
Every listing has a `condition` (`new`, `refurbished`, `used`, `for_parts`). Computers can also have
structured specs, all optional: `model`, `cpu`, `ram_gb`, `storage_gb` (1 TB = 1000), `screen_inches`,
`battery_health` (%) and `keyboard_layout` (`us`, `uk`, `de`, `fr`, `it`, `es`, `nordic`, `other`).

**Postman:** import `ecommerce.json`. Its Login request saves the token for the other requests.

For more detail, see [`ecommerce-main/README.md`](ecommerce-main/README.md) and [`frontend/README.md`](frontend/README.md).

## CI

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

- **Backend:** ESLint, build, Jest, migrations on an empty Postgres, a schema drift check
  (entities must match the migrations), the seed script, and `npm audit` for high/critical issues.
- **Frontend:** oxlint, test type-check, Jest, production build, and `npm audit`.
- **API Docker image:** builds the image, starts it against Postgres with `docker compose`, and
  calls `/health`.

Run the same checks locally with `npm test` from the repo root, plus
`docker compose --profile api up --build` for the image.

## Deployment

The frontend is on **Vercel**, the API runs as a Docker container on **Render**, and the database
is **Neon** PostgreSQL. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for why.

1. **Database (Neon):** create a project in the region you'll use on Render, and copy the
   connection string (it includes `sslmode=require`).
2. **API (Render):** New → Blueprint → pick this repo. Render reads `render.yaml` and asks for:
   - `DATABASE_URL`: the Neon connection string
   - `CORS_ORIGIN`: the Vercel URL (comma-separate several, e.g. a custom domain)
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the first admin, created by the first migration

   `JWT_SECRET` is generated for you. Migrations run when the container starts. Render deploys
   `main` only after CI passes, and switches traffic once `/health` answers.
3. **Demo catalog (once):** from `ecommerce-main`, run `DATABASE_URL='<neon url>' npm run seed`.
4. **Frontend (Vercel):** import the repo with **Root Directory** `frontend` and set `VITE_API_URL`
   to the Render URL (e.g. `https://thinkinred-api.onrender.com`). `vercel.json` already rewrites
   every route to `index.html`. Vercel deploys every push to `main` and gives each PR a preview URL.

The free Render plan sleeps after 15 minutes without traffic, so the first request afterwards
takes up to a minute. The Starter plan stays awake.

## Credits & legal

- **Trademarks:** ThinkPad, ThinkCentre and ThinkVision are trademarks of Lenovo. Product photos are © Lenovo or their respective owners and are used here for non-commercial portfolio purposes only.
- **Prices:** estimates of typical used prices on eBay.de, not live data.
- **Third-party UI:** the SplitText component is from [React Bits](https://reactbits.dev).
  The UI is built with [shadcn/ui](https://ui.shadcn.com), with icons from [Lucide](https://lucide.dev).
