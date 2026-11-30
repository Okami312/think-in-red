# ThinkInRed — API

NestJS + TypeORM + PostgreSQL backend for the ThinkInRed portfolio store. Not affiliated with Lenovo.

## Run locally

```bash
cp .env.example .env    # then set JWT_SECRET
npm install
npm run start:dev       # http://localhost:3000 — creates tables + seeds the admin
npm run seed            # load the demo catalog (18 products) if the table is empty
```

Admin login: `admin@example.com` / `admin123` (change via `ADMIN_EMAIL` / `ADMIN_PASSWORD` before the first run).

## Scripts

| Script                     | What                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `npm run start:dev`        | Dev server with watch mode                                  |
| `npm run migration:run`    | Apply migrations (use this in production)                   |
| `npm run seed`             | Load the demo catalog if there are no products              |
| `npm run seed -- --reset`  | **Delete all products** and reload the catalog              |
| `npm test`                 | Unit tests                                                  |

## API

| Method | Path                         | Auth | Notes                                         |
| ------ | ---------------------------- | ---- | --------------------------------------------- |
| POST   | `/auth/login`                |      | `{ email, password }` → `{ access_token, admin }` |
| GET    | `/products?category=laptops` |      | All products; category is optional            |
| GET    | `/products/search`           |      | Filtered, sorted, paginated (see below)       |
| GET    | `/products/facets`           |      | `{ models }`; optional `?category=`           |
| GET    | `/products/:id`              |      |                                               |
| POST   | `/products`                  | JWT  |                                               |
| PUT    | `/products/:id`              | JWT  | Partial update; `null` clears dates/image     |
| DELETE | `/products/:id`              | JWT  | Soft delete                                   |
| GET    | `/users/:id`                 |      | Public seller profile (no email)              |

Categories: `laptops`, `monitors`, `keyboards`, `mice`, `bags`, `desktops`, `other`.
Products also have `image_url`, `featured`, and `specs: [{ label, value }]`.

**Listing details.** `condition` is required: `new`, `refurbished`, `used` or `for_parts`.
Optional structured specs: `model`, `cpu`, `ram_gb`, `storage_gb` (1 TB = 1000), `screen_inches`,
`battery_health` (0–100) and `keyboard_layout` (`us`, `uk`, `de`, `fr`, `it`, `es`, `nordic`, `other`).
Send `null` to clear one. The `AddListingDetails` migration fills them for existing products
from their spec rows (Processor, Memory, Storage, Display, Condition).

**Search.** `GET /products/search?category=laptops&condition=used,refurbished&min_ram=16&sort=price_asc&page=2`
returns `{ items, total, page, limit }`. Filters (all optional, combined with AND): `q` (every word must
appear in the name, description, model, CPU or specs), `category`, `condition`, `model`, `seller_id`,
`min_price`, `max_price`, `min_ram`, `min_storage`, `min_battery`, `keyboard_layout`. `sort` is
`featured` (default: available first, then featured), `newest`, `price_asc` or `price_desc`;
`limit` defaults to 24 (max 60).

## Configuration

See `.env.example`. In production set `NODE_ENV=production`, `DATABASE_URL` (e.g. Neon,
with `sslmode=require`), `JWT_SECRET` and `CORS_ORIGIN` (the frontend URL), and run
`npm run migration:run` instead of relying on auto-sync.
