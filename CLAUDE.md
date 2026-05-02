# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

**The Florist** is a monorepo ecommerce MVP for a flower shop (Florería Colón). It has two apps:
- **`Backend/`** — REST API: Node.js + Express 5 + MySQL 8 (no ORM)
- **`Frontend/`** — Angular 19: public storefront + internal admin CMS

## Commands

All commands run from the workspace root.

```bash
npm run dev           # Backend + frontend concurrently
npm run dev:backend   # Backend only (nodemon)
npm run dev:frontend  # Angular dev server (exposed on 0.0.0.0)
npm run build         # Compile frontend for production
npm start             # Start backend in production mode
npm test              # Syntax check + frontend build (no real test suite yet)

npm run db:init       # Apply Backend/db/schema.sql via mysql CLI
npm run db:seed       # Wipe business data and load demo data
npm run db:reset      # db:init + db:seed
```

### Prerequisites
- Node.js, npm, MySQL 8 running locally, `mysql` CLI in PATH.
- Copy `Backend/.env.example` → `Backend/.env` and fill in `PORT`, `DB_*`, `JWT_SECRET`, `APP_URL`, `PASSWORD_RESET_TOKEN_TTL_MINUTES`.

## Architecture

### Backend request flow

```
route → middleware (auth + permissions) → controller → service → model → MySQL
```

- **Routes** (`*.routes.js`): thin, mount middleware, delegate to controllers.
- **Controllers** (`*.controller.js`): HTTP adapters only — extract `req` params, call service, return JSON. No business logic.
- **Services** (`*.service.js`): all business rules, validation, transactions, domain events.
- **Models** (PascalCase, e.g. `Product.js`): raw parameterized SQL via `mysql2/promise`. Accept an optional `connection` param to participate in explicit transactions.

Models always use the shared pool at `Backend/src/config/db.js`. Never create ad-hoc connections.

### Backend conventions

- **CommonJS only**: `require()` / `module.exports`. No ESM.
- All admin endpoints mount under `/api/...`; all public endpoints under `/api/site/...`.
- Paginated responses: `{ items, pagination: { page, pageSize, totalItems, totalPages, sortBy, sortOrder } }`.
- List query params: `page`, `pageSize`, `sortBy`, `sortOrder` (uniform across all list endpoints).
- Complex mutations (products, orders, users) must run in explicit transactions (`pool.getConnection()` → `beginTransaction` → `commit/rollback`).
- Error objects: use `Backend/src/utils/http-error.js` (`HttpError` with `statusCode`). Controllers return `400` with `{ error: err.message }`; auth middleware returns `401` (missing token) or `403` (invalid token).
- Code identifiers in English; documentation and error messages in Spanish.

### Permissions

Flat codes only — no roles: `USERS`, `ORDERS`, `PRODUCTS`.

- `auth.js` middleware validates JWT, reloads user + permissions from MySQL, attaches to `req.user`.
- `require-permissions.js` guards admin routes.
- The frontend consumes the same codes directly to gate UI modules.
- User registration is **internal only** — no public `POST /register` endpoint.

### Key domain rules

- **Price changes**: always write a snapshot to `product_price_history` when `price`, `has_vat`, or `vat_rate` changes.
- **Orders**: snapshot fiscal state (`subtotal`, `tax_total`, `total`) and shipping details at creation time. Orders must not depend on live product or shipping-method data.
- **Users**: soft-delete only (`is_active = 0`, `deactivated_at`). Deactivation clears reset-token state and blocks login.
- **Password reset**: store only a hashed token + expiry in MySQL; return the plain token in the API response (no mail provider configured).
- **Products**: `type` is `GENERAL | COMPLEMENT | MEMBERSHIP`; `has_vat` + `vat_rate` (default 19%) are per-product.

### Frontend architecture

- **Angular 19 standalone components** — no NgModules. Every component is `standalone: true` and declares its own imports.
- **State**: Angular Signals (`signal`, `computed`). No NgRx.
- **HTTP**: `HttpClient` with a functional auth interceptor that injects `Authorization: Bearer <token>`.
- **API base URL** resolved at runtime in `core/api.utils.ts` from `window.location`:
  ```ts
  `${protocol}//${hostname}:3000/api`
  ```
  Backend must run on port 3000 and be reachable from the same host.
- **Route guards**: `authGuard` (JWT present) and `permissionGuard` (checks permission code).
- **Admin routes**: `/admin-flowers/*` — protected.
- **Public routes**: `/` — storefront, cart, MercadoPago checkout.
- Do not use `environment.ts`; all API config belongs in `core/api.utils.ts`.
- Shared TypeScript interfaces live in `core/models.ts`.
- Separate API services by domain: `ProductsApiService` (admin) vs `SiteProductsApiService` (public).
- SCSS only, no component libraries — 100% custom design.

### Database

- `Backend/db/schema.sql` contains DDL + conditional ALTERs (safe migration style).
- `db-init.js` spawns the `mysql` CLI and pipes the SQL file — it does not use the Node MySQL pool.
- `db-seed.js` uses the **real service layer** (not raw SQL) to respect business validations.
- If `spec.md` mentions MongoDB or Mongoose, ignore it — the active database is MySQL.

## Demo credentials (after `npm run db:seed`)

| Email | Password | Permissions |
|---|---|---|
| `admin@floreriacolon.local` | `Floreria123!` | All |
| `ventas@floreriacolon.local` | `Ventas123!` | `ORDERS` |
| `catalogo@floreriacolon.local` | `Catalogo123!` | `PRODUCTS` |
| `operaciones@floreriacolon.local` | `Operaciones123!` | `USERS`, `ORDERS`, `PRODUCTS` |

## Testing

No active test suite. `npm test` runs `node --check` on backend JS files and a frontend build. Manual validation uses `npm run db:seed` to load realistic demo data.
