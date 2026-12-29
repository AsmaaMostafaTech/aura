# AURA — Immersive 3D Furniture & Smart Home E-commerce Platform

> Make Space for Beautiful Living.

AURA is a full-stack luxury furniture platform: an editorial storefront, an immersive 3D room
explorer you can shop inside, a 3D product customisation studio, a drag-and-drop room planner with
a 3D preview, an AI design assistant, a complete checkout flow and an admin dashboard.

```
aura/
├── client/            React 19 + Vite 8 + TypeScript + Tailwind v4 + Framer Motion + React Three Fiber
│   └── src/
│       ├── components/    ui (design system), layout, product, three (3D library), room, planner, assistant, cart, shop, checkout, account, admin
│       ├── pages/         Home, Shop, Product, RoomExplorer, Planner, DesignIntelligence, Wishlist, Bag, Checkout, Account, Auth, Admin
│       ├── services/      Typed REST client (one module per API domain)
│       ├── store/         Zustand stores: auth, cart, wishlist, theme, ui
│       ├── hooks/         Shared hooks (debounce, media queries, scroll lock, …)
│       └── lib/           Utilities, variant resolution, query client
├── server/            Node 24 + Express 5 + TypeScript
│   └── src/
│       ├── index.ts       Bootstrap (config → DB → auto-seed → middleware → routes → socket.io → static)
│       ├── config/        Typed environment
│       ├── db/            Driver abstraction (MySQL via mysql2 / SQLite via node:sqlite) + schema files
│       ├── middleware/    auth (JWT cookie), role guards, zod validation, rate limits, error handler
│       ├── routes/        Public API + /admin
│       ├── services/      auth, google oauth, stripe, storage (Cloudinary/local), mail, ai, recommendations, ratings
│       ├── seed/          Idempotent seeder (catalog, rooms, users, reviews, orders, designs)
│       └── tests/         Vitest API tests
├── shared/            Types + constants shared by client and server (single source of truth)
├── docs/              API.md (REST contract), FRONTEND.md (design system & conventions)
└── docker-compose.yml MySQL 8 for the production-like setup
```

## Quick start (zero configuration)

Requires **Node.js ≥ 22.5** (built-in SQLite is used when MySQL is not configured).

```bash
npm install
npm run dev          # API on http://localhost:4000 · storefront on http://localhost:5173
```

The API detects an empty database on first boot and seeds it automatically (47 products, 4 immersive
rooms, 16 users, ~170 reviews, ~70 orders, coupons, saved room designs). Images are served from
`server/uploads/seed/`.

**Seeded accounts**

| Role | Email | Password variable |
|---|---|---|
| Super admin | `admin@aura.studio` (or `SEED_ADMIN_EMAIL`) | `SEED_ADMIN_PASSWORD` |
| Admin | `designer@aura.studio` | `SEED_DESIGNER_PASSWORD` |
| Sample customers | listed in `server/src/seed/seed.ts` | `SEED_CUSTOMER_PASSWORD` |

Set these in `server/.env` before seeding. If one is missing, a random password is created and, in local
development only, printed in the console.
Coupons: `WELCOME10` (10 %), `AURA15` (15 % over $1,000), `FREESHIP` (free delivery), `STUDIO25` (expired — shows the invalid state).

### Production build

```bash
npm run build        # client → client/dist, server → server/dist
npm start            # serves the API and the built SPA from one process
```

### MySQL (production-like database)

```bash
docker compose up -d                       # MySQL 8 on :3306
cp server/.env.example server/.env         # set DB_CLIENT=mysql + MySQL credentials
npm run seed                               # rebuild schema + seed data
npm run dev
```

Switching back to SQLite: set `DB_CLIENT=sqlite` (default) — the schema files are mirrored 1:1.

## Environment variables (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `NODE_ENV` | `development` | `production` enables trust-proxy + SPA serving |
| `JWT_SECRET` | generated (warning logged) | Session JWT signing key (httpOnly cookie `aura_token`, 7 days) |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS origin for the dev server |
| `DB_CLIENT` | `sqlite` | `sqlite` or `mysql` |
| `SQLITE_PATH` | `./data/aura.db` | SQLite file |
| `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_DATABASE` | localhost / 3306 / aura / aura / aura | MySQL connection |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | – | Google OAuth sign-in (button hidden when unset) |
| `SMTP_URL` (or `SMTP_HOST/PORT/USER/PASS`) | – | Password-reset emails; when unset the API returns `devResetUrl` for testing |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | – | Stripe **test mode** card payments; when unset the branded *test payment environment* is used (no card charged) |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `AI_MODEL` | – / `https://api.openai.com/v1` / `gpt-4o-mini` | AURA Design Intelligence (any OpenAI-compatible endpoint: OpenAI, Z.AI GLM, OpenRouter…). When unset the assistant shows an honest "API key required" state |
| `CLOUDINARY_URL` | – | Image uploads to Cloudinary; otherwise local `server/uploads` |
| `UPLOAD_DIR` | `./uploads` | Local upload folder |
| `SEED_ADMIN_EMAIL` | `admin@aura.studio` | Seeded super admin email |
| `SEED_ADMIN_PASSWORD`, `SEED_DESIGNER_PASSWORD`, `SEED_CUSTOMER_PASSWORD` | random | Passwords of the seeded accounts |

Copy `server/.env.example` for the full annotated list.

## Feature map

| Area | What works |
|---|---|
| **Homepage** | Editorial hero with parallax + product tags, asymmetric collections grid, trending mosaic, curated spaces with hotspots, design-intelligence and planner promos, newsletter (stored in DB) |
| **Catalog** | 47 seeded products · filters (category, collection, style, room, material, price, in-stock) · sorting · search with live suggestions (⌘K) · pagination · quick view |
| **Product** | Gallery with hover zoom · **3D studio** (orbit, zoom, turntable, full screen) with live material/colour/finish/size changes · reviews with moderation · related products · recently viewed · wishlist |
| **Room Explorer** | Four immersive 3D showrooms (day/evening/night lighting, orbit, full screen) · occlusion-aware hotspots · product panel with variants that recolour the 3D piece live · add to bag · shop the whole room |
| **Room Planner** | Templates (Modern Living, Scandinavian Bedroom, Minimalist Dining, Contemporary Office) · add catalog products or props · drag, rotate, resize, duplicate, delete · snapping + collision hints · room size / floor / wall colours · 2D plan ↔ 3D preview · undo/redo · keyboard shortcuts · save & reopen designs (server, with thumbnails) |
| **Design Intelligence** | Real LLM chat with tool-calling against the live catalog (`search_products`, `get_product`, `materials_guide`), streamed over Socket.io, product cards in answers, style/room/budget context |
| **Commerce** | Bag (localStorage) with coupon validation · checkout with address validation · Stripe test-mode PaymentIntent + webhook, or the sandbox test gateway · order confirmation · order history with status timelines and cancellation |
| **Account** | Profile + password change · orders · saved designs · followed collections · recently viewed · personalised recommendations |
| **Auth** | Sign up, login, logout, httpOnly JWT, Google OAuth, password reset (email or dev link), role-based access |
| **Admin** | Overview KPIs + charts, analytics with date ranges, product CRUD with image upload + options editor, categories, inventory with low-stock + CSV export, orders with status updates (live via socket), customers (block / role change, super-admin only), coupons, review moderation, room-collection editor |
| **Theme** | Full light and dark themes |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | API + client with hot reload |
| `npm run seed` | Reset and reseed the database (SQLite or MySQL) |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | TypeScript check for client + server |
| `npm test` | API test suite (Vitest, in-memory SQLite) |

## Notes on assets

- **Furniture in 3D** is generated procedurally (React Three Fiber) so every material zone — upholstery, frame, top, shade, bedding — can be recoloured and re-materialised live. Products without a 3D model fall back to photography automatically.
- **Seed photography** was sourced from public web image search for demonstration only (`server/seed/images/credits.json` lists each source). Replace it with licensed brand photography (or Cloudinary URLs via the admin) before any production use.
- The seed catalog, rooms and planner templates live in `server/seed/data/*.json` and `shared/src/constants.ts` — edit them and run `npm run seed`.
