# فایل‌خانه — Persian Digital Products Storefront (Stage 2)

A Persian-first, RTL, mobile-first storefront foundation for a digital-products store.
Stage 2 moves the project from a JSON file store to a transactional PostgreSQL
foundation with a typed repository layer, payment-attempt lifecycle, download
entitlements, and a private-storage delivery adapter. The storefront still sells
**demo** products only.

> **Status: transactional demo foundation.**
> There is **no real Iranian payment gateway**, **no real product file**, **no customer
> account**, and **no production deployment** in this repository. Every product is a
> clearly labelled demo entry. The sandbox payment adapter is disabled in production by
> construction, and no code path can set an order to `paid`. Do not describe this
> repository as an operating store.

## خلاصهٔ فارسی

این مخزن مرحلهٔ دوم یک فروشگاه محصولات دیجیتال فارسی است: پایگاه دادهٔ تراکنشی PostgreSQL
با Drizzle، کاتالوگ، سفارش، تلاش پرداخت و مجوز دانلود، همراه با رابط کاربری راست‌به‌چپ و
موبایل‌محور. همهٔ محصولات نمونه‌اند، هیچ پرداخت واقعی انجام نمی‌شود و هیچ فایل تجاری در
مخزن نیست. جزئیات در `README` و پوشهٔ `docs/` آمده است.

## What is implemented

- Persian RTL UI with a mobile-first responsive layout, accessible landmarks, skip link,
  labelled form controls, visible focus styles, and Persian number formatting.
- Home page, product catalogue with search and category filters, product detail page,
  cart, checkout boundary, order status/download page, and a transparency page.
- Five original demo products with honest placeholder descriptions and generated
  gradient previews. No copyrighted assets are included.
- Client-side cart persisted in `localStorage`, validated and sanitized on read.
- Server-authoritative pricing: checkout reloads products from the catalogue and
  recomputes every line total; client-supplied prices are never trusted.
- Transactional PostgreSQL persistence (Drizzle ORM + SQL migrations) for products,
  orders, order items, payment attempts, payment events, download entitlements, and the
  audit log. Every order/payment/delivery mutation runs in a database transaction.
- Database-level invariants: unique order numbers, unique idempotency keys, unique
  entitlement per (order, product), status/currency/quantity check constraints,
  non-negative amounts, and `line_total = unit_price * quantity`.
- Payment-provider interface with two implementations:
  - `MockSandboxPaymentProvider` for local development only;
  - `NotConfiguredPaymentProvider` which fails closed everywhere else.
- Provider-neutral payment attempt lifecycle (`pending → initiated → verified | failed`)
  with amount/currency/order binding, an idempotency key, a dedupe-keyed event trail, and
  a callback verification contract (`lib/payment/callbacks.ts`) whose registry is empty
  until a real provider is selected.
- Explicit demo flow: checkout requires an acknowledgement, the sandbox page is labelled
  as a simulation, the order status is `demo_paid` (never `paid`), and the delivered file
  is a text placeholder with `X-Demo-Content: true`.
- Digital delivery boundary: HMAC-signed, short-lived download tokens; the route
  re-checks the payment-settled order state and a database entitlement on every request;
  no storage paths or permanent URLs are exposed.
- Private storage adapter (`lib/storage`) with a path-confined local implementation.
  With no storage configured, real delivery fails closed (`503`) and only demo text is
  served.
- Admin foundation gated by a scrypt password hash and an HMAC-signed session cookie.
  Admin is disabled unless both are configured. Admins can review orders, mark a
  verified/demo-paid order as fulfilled, cancel unpaid orders, and change demo prices or
  visibility. There is **no manual "mark as paid" action**.
- Zod validation, request-size limits, same-origin checks, rate limiting, generic error
  responses, security headers, and `noindex` defaults for a demo store.
- Automated tests for core logic and the API boundaries, plus lint, typecheck, and build
  scripts.

## What is deliberately not implemented

- No real payment provider. The callback endpoint and verification contract exist, but
  no adapter is registered, so every callback returns `503 PAYMENT_NOT_CONFIGURED`.
- No reconciliation, refund, or settlement job. Entitlement revocation exists as a
  function but is not wired to a refund workflow yet.
- No real digital product files, private object storage, virus scanning, or licence
  generation.
- No customer accounts, order history, email delivery, support workflow, tax, or invoice.
- No analytics, production SEO strategy, observability stack, or deployment pipeline.
- No always-on AOS operations agent. AOS is a later, explicitly scoped stage and must not
  be presented as a running service.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, server components, server actions) |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) |
| UI | React 19, Tailwind CSS 4, Vazirmatn via `next/font` |
| Validation | Zod 4 |
| Tests | Vitest 5, Testing Library, jsdom |
| Database | PostgreSQL 14+ (verified on 17.12) via Drizzle ORM 0.45 + `pg` 8 |
| Migrations | SQL files in `drizzle/` applied by `drizzle-orm` migrator |
| Auth | Node `scrypt` password hash + HMAC-SHA256 session cookie |
| Runtime verified | Node.js 24.22.3, npm 12.2.2 |

## Quick start

Prerequisites: Node.js 20.9 or newer (verified on Node 24.22.3), npm, and a PostgreSQL
14+ server you can create a database in.

```bash
npm install
cp .env.example .env.local      # set DATABASE_URL

# create the database once (example uses local PostgreSQL)
createdb -U postgres dps_dev

npm run db:migrate              # apply migrations + seed the demo catalogue
npm run dev
```

Open <http://localhost:3000>. The example environment enables the development-only demo
adapter. If `DATABASE_URL` is missing, the storefront renders an explicit
"database not configured" notice instead of an empty shop, and checkout, admin, and
downloads return `503`.

Integration tests need a disposable database:

```bash
createdb -U postgres dps_test
TEST_DATABASE_URL=postgresql://.../dps_test npm test
```

Each test file creates its own schema and drops it afterwards, so test data never lands
in the `public` schema of a developer database.

> `next start` (production mode) ignores `DEMO_PAYMENTS_ENABLED` and keeps checkout
> disabled. This is intentional and is covered by the smoke tests below.

### Demo purchase walkthrough

1. Open `/products`, choose a demo product, and add it to the cart.
2. Open `/cart` and continue to `/checkout`.
3. Fill the customer fields and tick the demo acknowledgement.
4. On `/demo/payment`, click **شبیه‌سازی پرداخت موفق**. No money moves.
5. The order page shows status **پرداخت آزمایشی (دمو)** and a short-lived link to a
   **text demo file**, not a real product.

### Admin setup (optional, disabled by default)

```bash
# Prefer the interactive prompt so the password is not kept in shell history.
npm run admin:hash
npm run gen:secret
```

Put the results in `.env.local` only:

```dotenv
ADMIN_PASSWORD_HASH=scrypt$...
ADMIN_SESSION_SECRET=<at least 32 characters>
```

Restart the server, open `/admin/login`, and sign in. Without both values, `/admin`
redirects to a setup page and no admin action is possible. See `docs/SECURITY.md`.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local` or real values.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DEMO_PAYMENTS_ENABLED` | No | `true` enables the sandbox adapter **only outside production**. Ignored in production. |
| `PAYMENT_PROVIDER` | No | `none` (default) or `mock`. `mock` is usable only with the demo flag in development. |
| `ADMIN_PASSWORD_HASH` | For admin | `scrypt$N$r$p$salt$hash`, generated by `npm run admin:hash`. |
| `ADMIN_SESSION_SECRET` | For admin | At least 32 characters. Signs the HttpOnly admin session cookie. |
| `DOWNLOAD_SIGNING_SECRET` | Production | At least 32 characters. Signs short-lived download tokens. In development an ephemeral secret is generated with a warning. |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string. Without it the catalogue, checkout, admin, and downloads are disabled. |
| `DATABASE_POOL_MAX` | No | Connection pool size per process (1-50, default 10). |
| `PRIVATE_STORAGE_PROVIDER` | No | `none` (default) or `local`. `local` enables real file delivery from `PRIVATE_STORAGE_DIR`. |
| `PRIVATE_STORAGE_DIR` | For real delivery | Directory with private product files. Must not be inside `public/`. |
| `TEST_DATABASE_URL` | For integration tests | Disposable database for schema-per-file test isolation. |
| `PORT` | No | Port used by `next dev` / `next start`. |

Admin is enabled only when **both** admin values are present and valid. Downloads in
production are enabled only when `DOWNLOAD_SIGNING_SECRET` is valid. There are no
hard-coded credentials.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload. |
| `npm run build` | Production build with TypeScript checking. |
| `npm start` | Production server (demo payments are ignored). |
| `npm run lint` | ESLint with Next.js core-web-vitals and TypeScript rules. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm test` | Vitest run (unit, component, and API-boundary tests). |
| `npm run check` | lint + typecheck + test + build. |
| `npm run gen:secret` | Prints a 48-byte base64url secret. |
| `npm run admin:hash` | Hashes an admin password with scrypt (interactive prompt preferred). |
| `npm run db:generate` | Generates a migration from `lib/db/schema.ts` (strips `"public".` qualifiers). |
| `npm run db:migrate` | Applies migrations and ensures the seed catalogue exists. |
| `npm run db:seed` | Inserts the demo catalogue without overwriting existing rows. |
| `npm run db:reset` | Migrate + seed (does not drop data). |

## Architecture

```text
app/
  layout.tsx                 RTL shell, font, demo banner, cart provider
  page.tsx                   Home
  products/                  Catalogue (search/category) and product detail
  cart/                      Cart page (client cart + server catalogue)
  checkout/                  Checkout boundary and disabled-payment state
  demo/payment/              Development-only sandbox confirmation page
  orders/[orderNumber]/      Order status and short-lived download links
  admin/login/               Gated login + setup instructions
  admin/(protected)/         Dashboard, orders, products (auth guard in layout)
  api/checkout/              Transactional order creation + payment initiation
  api/orders/[orderNumber]/  Sanitized order read with access token
  api/payment/mock/complete/ Sandbox verification (development only, idempotent)
  api/payment/callback/[provider]/ Provider callback (fail-closed, empty registry)
  api/downloads/[token]/     Signed delivery boundary (entitlement + storage)
  api/health/                Configuration + database reachability status
components/                  RTL UI, cart, checkout, previews, admin form
lib/
  db/                        schema.ts, client.ts (pool), errors.ts, migrate.ts, seed.ts
  catalog.ts                 Categories + demo seed catalogue
  cart.ts / cart-store.ts    Pure cart logic + localStorage external store
  orders/catalog.ts          Catalogue reads, admin price/visibility updates
  orders/orders.ts           Order creation, access, state machine, audit
  orders/payments.ts         Attempts, settlement, entitlements, revocation
  payment/                   Provider contract, sandbox adapter, fail-closed default,
                             callback verifier registry
  storage/                   Private storage adapter (local, path-confined)
  auth/                      scrypt hashing, HMAC sessions, cookie helpers
  downloads.ts               Short-lived HMAC download tokens
  delivery.ts                Single delivery boundary (demo text or private file)
  config.ts, validation.ts, http.ts, rate-limit.ts, money.ts, labels.ts
drizzle/                     Committed SQL migrations + journal
scripts/                     db-generate, db-migrate, db-seed, gen-secret, hash-password
tests/                       Vitest unit, component, route-handler, and DB integration tests
docs/                        Architecture, security, payments, roadmap
```

### Request flows

```text
Browse:     GET /products?q=... -> loadActiveCatalog() -> active products -> RTL cards
Checkout:   POST /api/checkout
              -> same-origin check + rate limit + Zod validation
              -> database configured? payment configured? (otherwise 503, no order)
              -> createOrder(): one transaction
                   SELECT ... FOR SHARE products, recompute every line total,
                   insert order + item snapshots (unique order number retry in savepoint)
              -> initiateOrderPayment(): create/reuse attempt by idempotency key,
                   call provider.initiate(); on failure mark attempt failed and cancel
                   the unpaid order in a second transaction
Demo pay:   POST /api/payment/mock/complete
              -> demo mode + access token + state checks
              -> settlePaymentAttempt(): one transaction locks attempt + order,
                   verifies provider/amount/currency, sets demo_paid, writes event,
                   creates entitlements, writes audit entry
              -> repeat calls return 200 { duplicate: true } with no new rows
Download:   GET /api/downloads/<signed-token>
              -> verify HMAC + expiry
              -> reload order, require settled payment + active entitlement row
              -> demo text, or private storage read (fails closed if unconfigured)
Admin:      /admin/(protected)/layout.tsx -> verify signed session or redirect
              -> server actions re-check the session before mutating
Callback:   POST /api/payment/callback/<provider>
              -> no registered verifier => 503, no database write
              -> verifier binds reference -> attempt; settlement re-checks amount/currency
```

### Order state machine

```text
awaiting_payment --(demo verification, dev only)--> demo_paid --(admin)--> fulfilled
awaiting_payment --(admin cancel)-----------------> cancelled
awaiting_payment --(initiation failure)-----------> cancelled
awaiting_payment --(real provider, NOT IMPLEMENTED)-> paid --(admin)--> fulfilled
```

`paid` exists in the type system for the future real-provider flow, but **no code path
can currently set it**: `settlePaymentAttempt` refuses any non-demo verification while
`isLivePaymentEnabled()` is hard-coded to `false`. Demo payments produce `demo_paid` with
`payment.demo = true`.

Every transition bumps `orders.state_version` and is guarded by a `WHERE state_version = ...`
condition, so a concurrent writer cannot overwrite a newer state.

### Data model

PostgreSQL tables (see `lib/db/schema.ts` and `drizzle/0000_commerce_core.sql`):

- `products` — seed catalogue: stable id/slug, Persian copy, integer Toman price
  (`bigint`), category, includes/licence/format/version, preview metadata, `demo`,
  `active`, optional private file metadata (`file_storage_key`, `file_name`,
  `file_content_type`). Admin changes price/visibility only.
- `orders` — `DP-XXXXXXXX` number, customer contact, subtotal/total, `currency`,
  `status`, `demo`, SHA-256 access-token hash, `state_version`, payment snapshot
  (`payment_provider_id`, `payment_demo`, `payment_status`, `payment_reference`,
  `paid_at`).
- `order_items` — immutable snapshot per line: product id, slug, name, unit price,
  quantity, line total, cart `position`.
- `payment_attempts` — provider id, mode, status, amount, currency, `idempotency_key`,
  provider reference, failure code, verification timestamp.
- `payment_events` — append-only trail per attempt (`initiated`, `verified`,
  `duplicate_ignored`, `amount_mismatch`, `failed`, `cancelled`) with a
  `(attempt_id, dedupe_key)` uniqueness rule so replays are observable but inert.
- `download_entitlements` — one active/revoked row per (order, product), created only by
  a settled payment.
- `audit_log` — admin and system actions (`order.fulfill`, `order.cancel`,
  `product.updated`, `payment.verified`, `payment.amount_mismatch`,
  `entitlements.revoked`).

Money is stored as `bigint` Toman so the largest admin price (1,000,000,000) times the
maximum quantity cannot overflow.

### Demo vs production boundary

| Capability | Development with demo flag | Production (`next start`) |
| --- | --- | --- |
| Checkout | Enabled with explicit demo acknowledgement | Disabled, `503 PAYMENT_NOT_CONFIGURED` |
| Payment | `mock-sandbox` only | `none`; a real provider must be implemented |
| Order status | `demo_paid` | No paid status without provider verification |
| Delivery | Demo text file | Disabled unless a real paid flow, signing secret, and private storage exist |
| Database | Required (`DATABASE_URL`) | Required; no JSON fallback exists |
| Admin | Enabled only with hash + session secret | Same; otherwise closed |
| Download secret | Ephemeral fallback with warning | Required, otherwise downloads are disabled |
| CSP | Includes `unsafe-eval` for React dev tooling | No `unsafe-eval`; `unsafe-inline` remains (Next.js inline bootstrap) |
| Indexing | `noindex` | `noindex` (demo store) |

## Security summary

- Admin is fail-closed: no hash or session secret means no login and no admin routes.
- Passwords are stored as scrypt hashes; comparison is timing-safe. Login attempts are
  rate-limited in memory and reset after a successful login.
- The admin cookie is HttpOnly, SameSite=Strict, Secure in production, and HMAC-signed
  with an 8-hour expiry.
- Checkout re-prices from the server catalogue, re-reads product availability inside the
  order transaction, and refuses to create an order when no provider is configured. Demo
  acknowledgement is mandatory in sandbox mode.
- Payment settlement is transactional and idempotent: amount, currency, and provider must
  match the stored attempt; a duplicate callback returns success without a second status
  change or entitlement; a mismatch is recorded and the order stays unpaid.
- Downloads require a valid HMAC token, a settled payment, and an active database
  entitlement. Tokens expire after 15 minutes; no storage path is exposed, and private
  storage keys are confined to the configured directory.
- Request bodies are size-limited while streaming (so a chunked body cannot bypass the
  cap), JSON content type is enforced, origins are checked on browser-facing
  state-changing routes, and error responses do not leak internals.
- No code path can set an order to `paid` while `isLivePaymentEnabled()` is `false`.
- Security headers include CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, and `frame-ancestors 'none'`.

Full threat model, production checklist, and limitations: [`docs/SECURITY.md`](docs/SECURITY.md).

## Verification evidence

Executed in this environment on 2026-12-21 with Node.js 24.22.3, npm 12.2.2,
Next.js 16.5.3, PostgreSQL 17.12, Drizzle ORM 0.45.4, and `pg` 8.23.1.

| Command | Result |
| --- | --- |
| `npm install` | Completed. |
| `npm run lint` | Passed with 0 errors. |
| `npm run typecheck` | Passed. |
| `npm test` (no `TEST_DATABASE_URL`) | **14 test files passed, 5 skipped; 72 tests passed, 58 skipped.** DB suites skip explicitly instead of failing. |
| `TEST_DATABASE_URL=... npm test` | **19 test files, 130 tests passed** against a real PostgreSQL server. |
| `npm run db:migrate` | Applied `0000_commerce_core.sql`: 7 tables + 5 seeded demo products. |
| `npm run build` | Passed; TypeScript check passed; all routes compiled. |

Database integration tests create a throwaway schema per test file (`dps_test_<random>`),
run the committed migrations into it, and drop it afterwards. They cover:

- order-creation rollback (fault injected with a trigger on `order_items`),
- concurrent order creation without duplicate numbers or lost writes,
- price snapshot immutability, and the largest allowed total (`10,000,000,000` Toman),
- check/unique/FK constraints (negative price, invalid category, duplicate order number,
  invalid status/currency, short token hash, quantity range, line-total consistency,
  duplicate product line),
- amount and currency mismatch settlement (order stays unpaid, event + audit persisted),
- provider mismatch, duplicate settlement, and concurrent duplicate callbacks,
- `paid` refusal while no live provider exists,
- settlement for a cancelled order, entitlement revocation,
- initiation failure cancelling the unpaid order,
- callback route: no verifier → `503`, first callback settles, replay is inert,
  amount mismatch → `400`, unknown reference → acknowledged without side effects,
  form-encoded body accepted, wrong content type `415`, oversized body `413`,
- download route: unpaid order `403`, missing entitlement `403`, revoked entitlement
  `403`, expired token `404`, tampered token `404`, foreign product `403`, private file
  streaming without leaking the storage path, unconfigured storage `503`, and a storage
  key that escapes the private directory `404`.

Runtime smoke test (development server + real PostgreSQL + demo flag):

- `GET /api/health` → `{"status":"ok","mode":"demo","paymentProvider":"mock","database":"configured","databaseReachable":true,"catalogProducts":5,"storage":"none","downloadsEnabled":true}`.
- `POST /api/checkout` → `201` with order `DP-PDCTTTSF`, demo payment URL, access token.
- `POST /api/payment/mock/complete` → `200 {duplicate:false}`; the immediate repeat
  returned `200 {duplicate:true}` with no second entitlement.
- `GET /api/orders/DP-PDCTTTSF` with `x-order-token` → `200`, status `demo_paid`, no
  customer PII, no token hash, no internal id.
- `GET /api/downloads/<signed>` → `200`, `X-Demo-Content: true`,
  `Content-Disposition: attachment; filename="demo-photo-preset-demo.txt"`, body starts
  with **فایل نمایشی — این محصول واقعی نیست**.
- Download for an unpaid order → `403`; token for a product outside the order → `403`.
- `POST /api/payment/callback/zarinpal` → `503 PAYMENT_NOT_CONFIGURED` (no provider
  registered, no database write).

Production smoke test (`next start` with the demo env still set):

- `GET /api/health` → `{"status":"ok","mode":"production-gated","paymentProvider":"none",...}`.
- `POST /api/checkout` → `503 PAYMENT_NOT_CONFIGURED`; no order row created.
- Demo payments are ignored in production by construction.

Smoke orders were deleted from the local development database afterwards. No real
credentials, customer data, or product files were created or committed.

## Acceptance criteria

- [x] A fresh developer can understand and run the project from this README.
- [x] Persian RTL responsive storefront renders (verified over HTTP and in the browser).
- [x] Commerce data lives in PostgreSQL with committed migrations and a typed repository.
- [x] Order creation, payment settlement, and entitlement creation are transactional.
- [x] Duplicate callbacks, amount/currency mismatch, unauthorized and expired downloads,
      and invalid order states have regression tests against a real database.
- [x] Demo vs production boundaries are explicit in code, UI, and documentation.
- [x] No secrets, fake payment success, fabricated product legitimacy, or unsecured
      download paths.
- [x] Actual lint, typecheck, test, build, and smoke-test outcomes are reported above.
- [x] Admin functionality is unavailable without real authentication configuration.
- [x] A real payment provider is not claimed or faked.

## Known limitations

- PostgreSQL is the only persistence layer; there is no JSON fallback. A missing or
  unreachable database disables catalogue, checkout, admin, and downloads (with an
  explicit notice) rather than degrading to a fake store.
- The schema and migrations were integration-tested against a single PostgreSQL 17
  instance. Multi-node deployments, connection poolers, and failover are not tested.
- Payment attempts and events are modelled, but no real provider adapter exists. A live
  integration needs an owner decision plus credentials, and `isLivePaymentEnabled()`
  must be deliberately implemented — it is not a flag.
- Private storage is a local-directory adapter only. No S3-compatible backend, signed
  object URLs, virus scanning, or licence generation.
- Entitlement revocation is implemented but not wired to a refund workflow; refunds are
  out of scope for this stage.
- Rate limiting and login throttling are in-memory, per process. A multi-instance
  deployment needs shared storage (for example Redis) and trusted proxy configuration.
- Download tokens are stateless and cannot be individually revoked before expiry; they
  are re-validated against order state and entitlement on every request.
- The order access cookie lasts two hours; there is no customer account recovery yet.
- CSP still allows `unsafe-inline` because Next.js injects inline bootstrap scripts;
  nonce-based CSP is future work.
- Product creation and real file upload are not implemented; only price and visibility
  of seed products can be changed.
- No automated browser E2E suite or CI workflow is configured; the runtime flows above
  were smoke-tested manually in this environment.
- No email, support, refund, tax, invoice, analytics, or production observability.

## Roadmap

See [`docs/ROADMAP.md`](docs/ROADMAP.md). The next stage is a real payment adapter for
an owner-selected Iranian provider (contract, sandbox credentials, callback signature),
followed by production private storage, customer accounts/order history, support,
analytics/SEO, and finally a scoped AOS operations agent (not an always-on service).

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — modules, flows, state machine.
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat model, controls, production checklist.
- [`docs/PAYMENTS.md`](docs/PAYMENTS.md) — provider interface and real integration rules.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — staged plan and non-goals.

## License

No license has been chosen for this repository yet. Until the owner adds one, do not
assume permission to reuse, redistribute, or sell any part of it.
