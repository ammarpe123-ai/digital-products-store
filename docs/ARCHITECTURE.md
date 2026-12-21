# Architecture

## Purpose and scope

Stage 1 delivers a runnable Persian RTL storefront with a trustworthy boundary between
browsing, order creation, payment verification, and digital delivery. It deliberately
stops before real money, real files, and customer accounts. The architecture is designed
so those can be added without moving trust to the browser.

## Runtime topology

- One Next.js 16 application (App Router, Node runtime for all API routes).
- Server components read the catalogue and orders directly.
- Client components own only UI state: the cart in `localStorage` and form state.
- JSON persistence lives under `DATA_DIR` (`store.json`) for a single process.
- No external services, queues, databases, or object storage are required to run stage 1.

## Module responsibilities

| Module | Responsibility | Trust level |
| --- | --- | --- |
| `lib/catalog.ts` | Categories, demo seed products, search normalization/filtering | Server + shared pure code |
| `lib/cart.ts` | Pure cart operations, sanitization, client price preview | Untrusted input; never authoritative |
| `lib/cart-store.ts` | `useSyncExternalStore` bridge to `localStorage` | Client only |
| `lib/orders/catalog.ts` | Merge seed products with admin overrides | Server |
| `lib/orders/orders.ts` | Order creation, lifecycle transitions, access token checks, audit | Server authoritative |
| `lib/orders/access.ts` | SHA-256 access-token hashing and timing-safe comparison | Server |
| `lib/payment/*` | Provider interface, sandbox adapter, fail-closed default | Server |
| `lib/downloads.ts` | HMAC-signed short-lived download tokens | Server |
| `lib/delivery.ts` | Single delivery boundary; demo text placeholder | Server |
| `lib/auth/password.ts` | scrypt hash and verification | Server |
| `lib/auth/session.ts` | HMAC-SHA256 admin session tokens (Web Crypto) | Server + testable |
| `lib/auth/admin.ts` | Cookie handling, gating, login throttling | Server |
| `lib/store/json-store.ts` | Schema validation, atomic write, process-local lock | Server |
| `lib/config.ts` | Environment parsing, feature gates, secret validation | Server |
| `lib/validation.ts` | Zod schemas for all mutations | Server boundary |
| `lib/http.ts` | Origin check, IP extraction, bounded JSON parsing | Server boundary |
| `lib/rate-limit.ts` | In-memory fixed-window limiter | Server, single instance |
| `app/api/*` | HTTP boundaries; map errors to safe responses | Server |
| `app/admin/(protected)/*` | Guarded admin pages and server actions | Server |

## Client/server boundary

The browser may send only product ids and quantities. It never sends a price that the
server accepts. `createOrder` loads the current catalogue, rejects unknown or inactive
products, clamps/validates quantities, recomputes line totals, and snapshots names and
prices into the order.

The browser also holds the order access token returned by checkout. The token is stored
in `sessionStorage` only long enough to confirm the sandbox payment, then exchanged for
an HttpOnly cookie. Download URLs contain a separate short-lived HMAC token.

## Flows

### Browse and cart

1. Server component loads active products (seed + overrides).
2. Search normalizes Persian/Arabic characters and filters name, summary, description,
   and category.
3. Product detail renders a generated placeholder preview and honest limitations.
4. Cart operations are pure functions; `priceCart` uses server-provided catalogue data
   only for display. Persisted cart data is sanitized on read.

### Checkout

1. `POST /api/checkout` verifies same-origin, rate limit, JSON content type, body size,
   and Zod shape.
2. If no provider is configured, return `503 PAYMENT_NOT_CONFIGURED` **before** creating
   an order.
3. Create an `awaiting_payment` order with a random `DP-XXXXXXXX` number and a 32-byte
   access token. Only the SHA-256 hash of the token is stored.
4. Ask the provider to initiate payment. The mock adapter returns
   `/demo/payment?order=...`; a real adapter would return a provider URL and reference.
5. Return the order number, access token, and payment URL with `Cache-Control: no-store`.

### Sandbox verification

1. `POST /api/payment/mock/complete` requires demo mode outside production.
2. It verifies the access token and `awaiting_payment` state, then sets `demo_paid`.
3. It sets an HttpOnly, SameSite=Lax order-access cookie for two hours.
4. It never sets `paid`; the payment metadata is `demo_succeeded` with `demo: true`.

### Delivery

1. The order page parses the cookie, reloads the order, and verifies the access token.
2. If the order is paid/demo-paid, it issues per-item download tokens with a 15-minute
   expiry.
3. `GET /api/downloads/[token]` verifies the HMAC and expiry, reloads the order, requires
   a paid/demo-paid state, and checks that the product belongs to the order.
4. The delivery module returns a demo text file. A real implementation must read from
   private storage and stream bytes; it must never expose a bucket path or permanent URL.

### Admin

1. `/admin/(protected)/layout.tsx` verifies the signed session or redirects.
2. Server actions re-check the session before every mutation.
3. Allowed mutations: cancel an unpaid order, mark a paid/demo-paid order fulfilled,
   update a seed product's price and visibility.
4. Every mutation appends an audit entry. No action can set `paid`.

## Order state machine

```mermaid
stateDiagram-v2
  [*] --> awaiting_payment
  awaiting_payment --> demo_paid: sandbox verification (dev only)
  awaiting_payment --> cancelled: admin cancel
  awaiting_payment --> paid: real provider (not implemented)
  demo_paid --> fulfilled: admin
  paid --> fulfilled: admin
```

## Persistence

`DATA_DIR/store.json`:

```json
{
  "schemaVersion": 1,
  "productOverrides": { "demo-photo-preset": { "priceToman": 240000, "active": true } },
  "orders": [],
  "auditLog": []
}
```

- Reads validate the shape; a corrupt file fails closed with `DATA_STORE_UNAVAILABLE`
  rather than silently discarding orders.
- Writes use a temp file plus `rename`, mode `0600`, with a process-local promise lock.
- The directory is gitignored and created on demand.
- This is not multi-instance safe. Replace it with a transactional database before
  production.

## Failure handling

| Condition | Behaviour |
| --- | --- |
| Payment not configured | `503`, no order created |
| Demo flag missing in sandbox route | `503`, no status change |
| Invalid input | `400` with a Persian message and stable error code |
| Unknown/inactive product | `400 PRODUCT_UNAVAILABLE` |
| Wrong order access token | `404` for reads, `400` for mutations |
| Invalid state transition | `400 INVALID_STATE` |
| Expired/tampered download token | `404` |
| Unpaid order download | `403` |
| Unexpected exception | Logged server-side; generic `500` to the client |
| Missing admin configuration | Login disabled; protected routes redirect |

## Extension points

- **Database:** replace `lib/store/json-store.ts` with a repository implementation
  exposing the same read/update contract. Add a unique index on `orderNumber`.
- **Real provider:** implement `PaymentProvider`, register it in
  `lib/payment/index.ts`, and add a verified callback route. See `docs/PAYMENTS.md`.
- **Real delivery:** replace `buildDeliveryFile` with a private-storage stream and keep
  the token/entitlement checks unchanged.
- **Accounts:** add customer authentication and link orders to customer ids; the current
  two-hour cookie is a temporary access mechanism.
