# فایل‌خانه — Persian Digital Products Storefront (Stage 1)

A Persian-first, RTL, mobile-first storefront foundation for a digital-products store.
This is the first verifiable stage of the project: a working catalogue, cart, order
boundary, gated admin foundation, and a delivery boundary that is safe by default.

> **Status: demo-only foundation.**
> There is **no real Iranian payment gateway**, **no real product file**, **no customer
> account**, and **no production deployment** in this repository. Every product is a
> clearly labelled demo entry. The sandbox payment adapter is disabled in production by
> construction. Do not describe this repository as an operating store.

## خلاصهٔ فارسی

این مخزن مرحلهٔ اول یک فروشگاه محصولات دیجیتال فارسی است: صفحهٔ خانه، فهرست و جست‌وجوی
محصول، صفحهٔ جزئیات، سبد خرید، مرز سفارش و پرداخت، تحویل فایل پس از تأیید سمت سرور، و
پایهٔ مدیریت با ورود محافظت‌شده. همهٔ محصولات نمونه‌اند، هیچ پرداخت واقعی انجام نمی‌شود و
هیچ فایل تجاری در مخزن نیست. جزئیات در `README` و پوشهٔ `docs/` آمده است.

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
- Payment-provider interface with two implementations:
  - `MockSandboxPaymentProvider` for local development only;
  - `NotConfiguredPaymentProvider` which fails closed everywhere else.
- Explicit demo flow: checkout requires an acknowledgement, the sandbox page is labelled
  as a simulation, the order status is `demo_paid` (never `paid`), and the delivered file
  is a text placeholder with `X-Demo-Content: true`.
- Digital delivery boundary: HMAC-signed, short-lived download tokens; the route
  re-checks order status and entitlement on every request; no storage paths or permanent
  URLs are exposed.
- Admin foundation gated by a scrypt password hash and an HMAC-signed session cookie.
  Admin is disabled unless both are configured. Admins can review orders, mark a
  verified/demo-paid order as fulfilled, cancel unpaid orders, and change demo prices or
  visibility. There is **no manual "mark as paid" action**.
- Zod validation, request-size limits, same-origin checks, rate limiting, generic error
  responses, security headers, and `noindex` defaults for a demo store.
- Automated tests for core logic and the API boundaries, plus lint, typecheck, and build
  scripts.

## What is deliberately not implemented

- No real payment provider, payment callback, reconciliation, refund, or settlement.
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
| Storage | JSON file store (single-instance development only) |
| Auth | Node `scrypt` password hash + HMAC-SHA256 session cookie |
| Runtime verified | Node.js 24.22.3, npm 12.2.2 |

## Quick start

Prerequisites: Node.js 20.9 or newer (verified on Node 24), npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. The example environment enables the development-only demo
adapter.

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
| `DATA_DIR` | No | Directory for `store.json` (orders, product overrides, audit log). Defaults to `.data`. Single-instance only. |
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
  api/checkout/              Server-authoritative order creation
  api/orders/[orderNumber]/  Sanitized order read with access token
  api/payment/mock/complete/ Sandbox verification (development only)
  api/downloads/[token]/     Signed delivery boundary
  api/health/                Minimal configuration status
components/                  RTL UI, cart, checkout, previews, admin form
lib/
  catalog.ts                 Categories + demo seed catalogue
  cart.ts / cart-store.ts    Pure cart logic + localStorage external store
  orders/                    Catalogue overrides, order lifecycle, access tokens
  payment/                   Provider interface, mock adapter, fail-closed default
  auth/                      scrypt hashing, HMAC sessions, cookie helpers
  downloads.ts               Short-lived HMAC download tokens
  delivery.ts                Single demo delivery boundary
  store/json-store.ts        Atomic JSON read-modify-write (single process)
  config.ts, validation.ts, http.ts, rate-limit.ts, money.ts, labels.ts
tests/                       Vitest unit, component, and route-handler tests
docs/                        Architecture, security, payments, roadmap
```

### Request flows

```text
Browse:     GET /products?q=... -> filter active catalogue -> RTL cards
Checkout:   POST /api/checkout
              -> same-origin check + rate limit + Zod validation
              -> payment configured? (otherwise 503, no order)
              -> createOrder() reloads server prices and stores an order
              -> provider.initiate() (mock URL in development)
Demo pay:   POST /api/payment/mock/complete
              -> demo mode + access token + state checks
              -> status = demo_paid (never paid)
              -> HttpOnly order-access cookie (2 hours)
Download:   GET /api/downloads/<signed-token>
              -> verify HMAC + expiry
              -> reload order, require paid/demo-paid + entitlement
              -> stream demo text file with X-Demo-Content: true
Admin:      /admin/(protected)/layout.tsx -> verify signed session or redirect
              -> server actions re-check the session before mutating
```

### Order state machine

```text
awaiting_payment --(demo verification, dev only)--> demo_paid --(admin)--> fulfilled
awaiting_payment --(admin cancel)-----------------> cancelled
awaiting_payment --(real provider, NOT IMPLEMENTED)-> paid --(admin)--> fulfilled
```

`paid` exists in the type system for the future real-provider flow, but **no code path
can currently set it**. Demo payments produce `demo_paid` with `payment.demo = true`.

### Data model

- `Product`: stable id/slug, Persian name/summary/description, category, integer Toman
  price, includes list, licence/format/version, generated preview metadata, `demo: true`.
- `Order`: random `DP-XXXXXXXX` number, immutable item snapshot (name, unit price,
  quantity, line total), subtotal/total, customer contact, status, payment metadata,
  SHA-256 hash of the access token, timestamps, `demo: true`.
- `ProductOverride`: admin-controlled price and visibility per seed product.
- `AuditEntry`: admin actions (`order.fulfill`, `order.cancel`, `product.updated`).
- `store.json`: schema version 1, written atomically via temp file + rename, with a
  process-local mutex. Not safe across multiple processes or instances.

### Demo vs production boundary

| Capability | Development with demo flag | Production (`next start`) |
| --- | --- | --- |
| Checkout | Enabled with explicit demo acknowledgement | Disabled, `503 PAYMENT_NOT_CONFIGURED` |
| Payment | `mock-sandbox` only | `none`; a real provider must be implemented |
| Order status | `demo_paid` | No paid status without provider verification |
| Delivery | Demo text file | Disabled unless a real paid flow and signing secret exist |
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
- Checkout re-prices from the server catalogue and refuses to create an order when no
  provider is configured. Demo acknowledgement is mandatory in sandbox mode.
- Downloads require a valid HMAC token, a verified paid/demo-paid order, and an item
  entitlement check. Tokens expire after 15 minutes; no storage path is exposed.
- Request bodies are size-limited, JSON content type is enforced, origins are checked on
  state-changing routes, and error responses do not leak internals.
- Security headers include CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, and `frame-ancestors 'none'`.

Full threat model, production checklist, and limitations: [`docs/SECURITY.md`](docs/SECURITY.md).

## Verification evidence

Executed in this environment on 2026-12-21 with Node.js 24.22.3, npm 12.2.2, and
Next.js 16.5.3.

| Command | Result |
| --- | --- |
| `npm install` | Completed; 452 packages installed. |
| `npm run lint` | Passed with 0 errors and 0 warnings. |
| `npm run typecheck` | Passed. |
| `npm test` | **15 test files, 85 tests passed** (unit, component, route-handler integration). |
| `npm run build` | Passed; TypeScript check passed; all routes compiled. |

Production smoke test (`npm start`, demo env still set):

- `GET /` → `200`, HTML contains `dir="rtl"` and Persian storefront copy.
- `GET /products?q=پریست` → `200` and returns the matching demo product.
- `GET /api/health` → `{"status":"ok","mode":"production-gated","paymentProvider":"none",...}`.
- `GET /checkout` → renders **پرداخت آنلاین پیکربندی نشده است**.
- `POST /api/checkout` → `503 PAYMENT_NOT_CONFIGURED`; no order or `.data` file created.
- `GET /admin` → `307` redirect to `/admin/login`; login shows the disabled/setup state.
- Security headers observed on `/` (CSP, nosniff, DENY framing, referrer policy).

Development smoke test (`npm run dev` with the demo flag):

- `POST /api/checkout` → `201` with order `DP-Z2L5P2EK`, demo payment URL, access token.
- `GET /api/orders/DP-Z2L5P2EK` with `x-order-token` → `200`; customer PII is not exposed.
- `POST /api/payment/mock/complete` → `200`; sets HttpOnly order-access cookie; status
  becomes `demo_paid`.
- `GET /api/downloads/<signed>` → `200`, `X-Demo-Content: true`,
  `Content-Disposition: attachment; filename="demo-photo-preset-demo.txt"`, body starts
  with **فایل نمایشی — این محصول واقعی نیست**.
- Order page renders **پرداخت آزمایشی (دمو)** and the demo download link.
- Admin login via the browser succeeded with a locally generated scrypt hash; the
  dashboard rendered; marking a demo-paid order as fulfilled succeeded and was audited.

The demo order and data from smoke tests were written to a temporary directory, not to
the repository. No real credentials or secrets were used or committed.

## Acceptance criteria

- [x] A fresh developer can understand and run the project from this README.
- [x] Persian RTL responsive storefront renders (verified over HTTP and in the browser).
- [x] Core UI and business logic have automated tests (85 tests).
- [x] Demo vs production boundaries are explicit in code, UI, and documentation.
- [x] No secrets, fake payment success, fabricated product legitimacy, or unsecured
      download paths.
- [x] Actual lint, typecheck, test, build, and smoke-test outcomes are reported above.
- [x] Admin functionality is unavailable without real authentication configuration.
- [x] A real payment provider is not claimed or faked.

## Known limitations

- The JSON store is single-instance only; multi-process writes are not coordinated.
- Rate limiting and login throttling are in-memory and reset on restart.
- The order access cookie lasts two hours; there is no customer account recovery yet.
- Download tokens are stateless and cannot be individually revoked before expiry; they
  are re-validated against order status on every request.
- CSP still allows `unsafe-inline` because Next.js injects inline bootstrap scripts;
  nonce-based CSP is future work.
- Product creation and real file upload are not implemented; only price and visibility
  of seed products can be changed.
- No automated browser E2E suite or CI workflow is configured; the browser flow was
  smoke-tested manually in this environment.
- No email, support, refund, tax, invoice, analytics, or production observability.

## Roadmap

See [`docs/ROADMAP.md`](docs/ROADMAP.md). The next stage is real payment verification
with an owner-selected Iranian provider, followed by private file storage and delivery,
customer accounts/order history, support, analytics/SEO, and finally a scoped AOS
operations agent (not an always-on service).

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — modules, flows, state machine.
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat model, controls, production checklist.
- [`docs/PAYMENTS.md`](docs/PAYMENTS.md) — provider interface and real integration rules.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — staged plan and non-goals.

## License

No license has been chosen for this repository yet. Until the owner adds one, do not
assume permission to reuse, redistribute, or sell any part of it.
