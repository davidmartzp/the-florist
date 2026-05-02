# Copilot instructions for this repository

## Repository state

This repository now has a simple monorepo structure:

- `Backend/` contains the Express + MySQL API.
- `Frontend/` contains the Angular admin panel.
- `spec.md` remains the functional source of truth, with the explicit user override that the database target is **MySQL**.

The committed backend uses `mysql2/promise` with a pooled connection under `Backend/src/config/db.js`.

## Commands documented in the repo

The workspace now exposes root-level scripts for the main flows:

```bash
npm run dev
npm run dev:backend
npm run dev:frontend
npm run build
npm run db:init
npm run db:seed
npm run db:reset
npm run dev
npm test
```

There is still no backend unit-test suite; the current validation is command-based.

## High-level architecture from `spec.md`

The intended application is a Node.js ecommerce backend using Express, MySQL, JWT, and `bcryptjs`, organized with an MVC-style separation plus a service layer:

- `Backend/src/app.js` creates the Express app, enables `cors`, parses JSON, exposes `/health`, and mounts `/api/auth`, `/api/users`, `/api/catalogs`, `/api/categories`, `/api/products`, `/api/orders`, `/api/shipping-methods`, and `/api/tags`.
- `routes/` should remain thin and map HTTP endpoints to controller functions. The spec uses filenames like `product.routes.js`, `auth.routes.js`, and `order.routes.js`.
- `controllers/` are request/response adapters. They call a service, return JSON, and translate service failures into HTTP responses.
- `services/` own business logic and data access orchestration. The committed code now separates auth, user management, and access-control concerns.
- `models/` represent the persistence layer for `User` plus access-control tables through raw MySQL queries using the shared pool.
- `middlewares/auth` verifies the JWT, reloads the current user from MySQL, and attaches the live permission set to `req.user`.

The main request flow is:

`route -> controller -> service -> persistence layer`

Important domain behavior described by the spec:

- User registration is internal-only. Do not add a public `POST /register` endpoint unless requirements explicitly change.
- Auth login returns a JWT signed with `process.env.JWT_SECRET`.
- Internal user creation happens under `/api/users`, not `/api/auth`.
- Password recovery is split into request and reset steps: the service stores only a hashed reset token plus expiry in MySQL, and returns the plain token in the API response for MVP/local use because no mail provider is configured yet.
- The first committed CRUD is `users`: list, fetch by id, create, update, and deactivate.
- Access control is permission-only. Users receive flat permission codes like `USERS`, `ORDERS`, and `PRODUCTS` through `user_permissions`, with no role layer.
- Products must support many-to-many classification: a product can belong to multiple categories and have multiple tags.
- Products can belong directly to catalogs through `product_catalogs`.
- Product CRUD is now implemented and returns hydrated category, tag, and catalog relations.
- Products also store `hasVat` and `vatRate` so each item can apply IVA optionally, with `19` as the default rate.
- Products now keep a `product_price_history` trail so price and IVA changes can be audited over time.
- Categories and catalogs already have internal CRUDs protected by the `PRODUCTS` permission. Tags currently support create/delete only.
- Product listing supports filters through query params: `q`, `minPrice`, `maxPrice`, `inStock`, `categoryIds`, `tagIds`, and `catalogIds`.
- Internal list endpoints now share a paginated response contract: `{ items, pagination }`.
- Orders now persist `subtotal`, `taxTotal`, and `total`, and each `order_item` snapshots the product name, unit price, IVA flags, and monetary totals used at creation time.
- Order create/update/delete runs inside transactions, validates stock, recalculates totals, and updates inventory consistently.
- Shipping methods are now a dedicated internal CRUD under the orders domain, and orders can optionally include or exclude shipping price from the final total.
- Orders depend on authenticated user context from the JWT middleware (`req.user.id`) and are protected by the `ORDERS` permission.

## Key conventions from the spec

- Keep controllers thin. Business rules belong in `services/`, not in route handlers or controllers.
- Use CommonJS modules (`require`, `module.exports`) unless the codebase is explicitly migrated.
- Preserve the naming convention shown in the spec: `*.routes.js`, `*.controller.js`, `*.service.js`, and model files like `Product.js`, `User.js`, `Order.js`.
- Keep API mount points under `/api/...` as shown in `app.js`.
- Use environment variables for secrets, especially `JWT_SECRET`.
- Treat user creation as an internal workflow (admin tooling, seed data, or controlled backoffice flow), not as a public auth route.
- When spec examples mention MongoDB or Mongoose, treat that as outdated implementation detail; the active database choice is MySQL.
- Error handling in the spec is explicit at the controller/middleware boundary: controllers return `400` with `{ error: err.message }`, auth middleware returns `401` for missing tokens and `403` for invalid tokens.
- Reuse the shared pool in `Backend/src/config/db.js` for data access instead of creating ad hoc MySQL connections.
- Keep auth-specific persistence fields in the `users` table: `password_hash`, `reset_password_token_hash`, `reset_password_expires_at`, `is_active`, and `deactivated_at`.
- Product taxonomy should be modeled with dedicated tables and join tables (`categories`, `tags`, `product_categories`, `product_tags`), not comma-separated fields.
- Catalogs should be modeled separately and linked directly to products through `product_catalogs`.
- Product create/update should replace category, tag, and catalog assignments transactionally so join tables remain consistent.
- Product creation and pricing changes should write a historical snapshot of `price`, `hasVat`, and `vatRate` to `product_price_history`.
- Historical orders must not depend on live product tax configuration; store IVA-related snapshots in `order_items`.
- Historical orders should also snapshot shipping name and shipping price at the order level so deleting or editing a shipping method does not rewrite past orders.
- Use transactions for user mutations that also update access-control records.
- Permission codes are module-level keys intended to be consumed directly by the frontend for access gating, e.g. `USERS`, `ORDERS`, `PRODUCTS`.
- Backend route protection should also use the same flat permission codes; do not reintroduce role inheritance or granular `users.read`-style permissions unless requirements change.
- `page`, `pageSize`, `sortBy`, and `sortOrder` are the standard list query params for `users`, `categories`, `catalogs`, `products`, `orders`, and `shipping-methods`.
- Soft deactivation is the current user lifecycle rule; deactivation clears reset-token state and blocks future login.
- Preserve the same domain entities and request flow, but map them to MySQL tables instead of MongoDB collections.
- Demo data seeding lives in `Backend/scripts/db-seed.js` and intentionally reloads florist-themed sample business data for local development.
- The documentation is in Spanish, while code identifiers and examples are in English. Keep that split consistent unless the repository adopts a different standard.

## Scope cues from the current spec

The spec describes an MVP backend, not a finished implementation. Future sessions should not assume the full system already exists.

- Catalog CRUD currently implements `GET /api/catalogs`, `GET /api/catalogs/:catalogId`, `POST /api/catalogs`, `PATCH /api/catalogs/:catalogId`, and `DELETE /api/catalogs/:catalogId`.
- Category CRUD currently implements `GET /api/categories`, `GET /api/categories/:categoryId`, `POST /api/categories`, `PATCH /api/categories/:categoryId`, and `DELETE /api/categories/:categoryId`.
- Product CRUD currently implements `GET /api/products`, `GET /api/products/:productId`, `POST /api/products`, `PATCH /api/products/:productId`, and `DELETE /api/products/:productId`.
- Product pricing history currently implements `GET /api/products/:productId/price-history`.
- `GET /api/products` supports comma-separated relation filters like `categoryIds=1,2`, `tagIds=3`, and `catalogIds=4`, plus text/price/stock filters.
- Product payloads now include `hasVat` and `vatRate`.
- Orders currently implement `GET /api/orders`, `GET /api/orders/:orderId`, `POST /api/orders`, `PATCH /api/orders/:orderId`, and `DELETE /api/orders/:orderId`.
- Orders accept optional `shippingMethodId`, `shippingPrice`, and `includeShippingPrice` fields.
- `GET /api/orders` supports `page`, `pageSize`, `sortBy`, `sortOrder`, `status`, `userId`, and `shippingMethodId`.
- Shipping methods currently implement `GET /api/shipping-methods`, `GET /api/shipping-methods/:shippingMethodId`, `POST /api/shipping-methods`, `PATCH /api/shipping-methods/:shippingMethodId`, and `DELETE /api/shipping-methods/:shippingMethodId`.
- `GET /api/users`, `GET /api/categories`, `GET /api/catalogs`, `GET /api/products`, `GET /api/orders`, and `GET /api/shipping-methods` all support `page`, `pageSize`, `sortBy`, and `sortOrder`.
- Tag endpoints currently implement `POST /api/tags` and `DELETE /api/tags/:tagId`.
- Auth currently implements `POST /login`, `POST /forgot-password`, and `POST /reset-password`. Registration should remain internal-only.
- Internal user management currently implements `GET /api/users/access-control`, `GET /api/users`, `GET /api/users/:userId`, `POST /api/users`, `PATCH /api/users/:userId`, and `PATCH /api/users/:userId/deactivate`.
- `GET /api/users/access-control` currently returns the available flat permission catalog for administrative UIs.
- Orders are implemented with stock validation and tax-aware totals.
- Future enhancements listed in the spec include payments, pagination, search/filtering, logs, and tests.
