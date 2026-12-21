# Architecture

This document describes the Stage 2 system: a Persian RTL storefront whose commerce
data lives in PostgreSQL. It is still a demo store — no real payment provider and no
real product files are configured.

## Layers

```text
UI (server components + client cart)
  app/*, components/*
        │  reads through
        ▼
Domain services (lib/orders/*)
  catalog.ts   products, admin price/visibility
  orders.ts    order creation, access checks, state machine, audit reads
  payments.ts  payment attempts, settlement, entitlements, revocation
        │  uses
        ▼
Persistence (lib/db/*)
  schema.ts    Drizzle table definitions + constraints
  client.ts    pg Pool, Drizzle instance, lazy per-URL cache
  migrate.ts   drizzle-orm migrator
  seed.ts      idempotent demo catalogue seed
```

Cross-cutting boundaries:

- `lib/payment` — provider contract, sandbox adapter, fail-closed default, callback
  verifier registry.
- `lib/storage` — private storage adapter interface and a path-confined local adapter.
- `lib/delivery.ts` — the only place that turns an order + entitlement into file bytes.
- `lib/config.ts` — reads environment on every call (no cached secret state), so tests
  and server actions always see current configuration.

## Data model

Seven tables, all created by `drizzle/0000_commerce_core.sql`:

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `products` | Seed catalogue + optional private file metadata | unique slug, non-negative price, category whitelist, file metadata all-or-nothing |
| `orders` | Order header + payment snapshot + access-token hash | unique order number, status/payment-status/currency whitelists, 64-hex token hash, `state_version` |
| `order_items` | Immutable price/name snapshot per line | unique `(order, product)` and `(order, position)`, quantity 1–10, `line_total = unit_price * quantity` |
| `payment_attempts` | One row per provider/order/amount attempt | unique `idempotency_key`, unique `(provider, reference)`, status/mode whitelists |
| `payment_events` | Append-only attempt trail | unique `(attempt, dedupe_key)`, event-type whitelist |
| `download_entitlements` | What an order may download | unique `(order, product)`, status `active`/`revoked` |
| `audit_log` | Admin and system actions | actor whitelist |

Money columns are `bigint` (integer Toman). The maximum admin price (1,000,000,000)
times the maximum quantity (10) stays far inside the `bigint` range, and the JavaScript
`number` representation stays inside `Number.MAX_SAFE_INTEGER`.

## Transaction boundaries

Every commerce mutation is a single database transaction.

**Order creation** (`createOrder`)

1. Validate shape, duplicate lines, quantities (service level).
2. `SELECT ... FOR SHARE` the referenced products so an admin price/visibility change
   cannot land between the price read and the order insert.
3. Recompute every line total from the stored price; reject inactive/unknown products.
4. Insert the order. A colliding `DP-XXXXXXXX` number aborts the insert, which in
   PostgreSQL aborts the transaction, so each attempt runs inside a savepoint and is
   retried up to five times.
5. Insert item snapshots. Any failure rolls the whole transaction back — no order row
   and no items survive.

**Payment initiation** (`initiateOrderPayment`)

1. Transaction 1: lock the order, verify the access token and `awaiting_payment`, insert
   (or reuse) the attempt keyed by `init:<order>:<provider>:<total>:<currency>`.
2. Provider call happens outside any transaction (network I/O must not hold locks).
3. On failure: transaction 2 marks the attempt `failed`, appends a `failed` event, and
   cancels the still-unpaid order with an audit entry. The customer is never left with an
   orphan `awaiting_payment` order that cannot be retried.
4. On success: transaction 3 stores the provider reference and an `initiated` event.

**Settlement** (`settlePaymentAttempt`)

One transaction that locks the attempt and the order (`FOR UPDATE`) and then:

1. Returns `duplicate` if the attempt is already `verified` (no second status change, no
   second entitlement).
2. Rejects providers other than the attempt's provider.
3. Compares the verified amount **and** currency against both the attempt and the order.
   A mismatch marks the attempt `failed`, appends an `amount_mismatch` event and an audit
   entry, leaves the order unpaid, and throws after commit so the record survives.
4. Refuses non-demo verifications while `isLivePaymentEnabled()` is `false`.
5. Requires `awaiting_payment`, then updates the order with a `WHERE state_version = ...`
   guard, marks the attempt `verified`, appends a `verified` event, creates one
   entitlement per item (`ON CONFLICT DO NOTHING`), and writes an audit entry.

Failure outcomes are **returned from** the transaction and thrown after it commits. That
is deliberate: throwing inside would roll back the audit trail that explains the refusal.

**Admin actions** (`applyAdminOrderAction`, `revokeOrderEntitlements`) also run in
transactions with row locks, `state_version` guards, and audit entries.

## Request lifecycle

```text
POST /api/checkout
  origin check → rate limit → database configured? → provider configured? →
  Zod validation → demo acknowledgement → createOrder → initiateOrderPayment → 201

POST /api/payment/mock/complete        (development only)
  origin check → rate limit → demo config → Zod → markDemoPaid →
  (access token → state → provider.verify → settlePaymentAttempt) → 200 + HttpOnly cookie

POST /api/payment/callback/[provider]  (production path, currently unregistered)
  provider id shape → database → rate limit → verifier lookup (empty ⇒ 503) →
  body read with size cap → verifier.verify(rawBody, fields, findAttempt) →
  attempt lookup → settlePaymentAttempt → 200

GET /api/downloads/[token]
  signing secret? → database? → rate limit → HMAC + expiry →
  order exists? → payment settled? → active entitlement for this product? →
  demo text or private storage read → stream with no-store headers
```

## Failure modes (intentional)

| Condition | Behaviour |
| --- | --- |
| `DATABASE_URL` missing | Pages show a database notice; APIs return `503 DATABASE_NOT_CONFIGURED` |
| Database unreachable | `loadCatalog()` logs and renders the notice; APIs surface `503`/`500` without internals |
| No payment provider | Checkout `503 PAYMENT_NOT_CONFIGURED`, no order row |
| No registered callback verifier | Callback `503`, no database write |
| No private storage | Real delivery `503`; demo delivery unaffected |
| Storage key escapes the base directory | `404`, never a file read |
| Entitlement missing/revoked | `403` even when the order is paid |

## Migrations

- `lib/db/schema.ts` is the source of truth.
- `npm run db:generate` runs `drizzle-kit generate` and then strips the `"public".`
  qualifier from the generated SQL, so the same migration can be applied to any schema
  (production `public`, CI, or a per-test schema). Do not hand-edit generated SQL except
  through that script.
- `npm run db:migrate` applies committed migrations and seeds the demo catalogue. It is
  safe to re-run; the seed never overwrites an existing product row.
- Because Stage 2 rewrote the single initial migration, a database created from the
  Stage 1 JSON store (which had none) is unaffected, but a database created from an
  earlier draft of `0000` must be recreated. There is no production data at this stage.

## Testing strategy

- Unit/component tests (`tests/*.test.ts`) run without a database.
- Integration tests (`tests/db/*.test.ts`) require `TEST_DATABASE_URL`. Each file creates
  a random schema, runs the committed migrations into it, and drops it afterwards.
- Route handlers are imported directly and exercised with `Request` objects, so the
  tests cover the real HTTP boundary, not a reimplementation.
- The rollback test injects a failing trigger on `order_items` to prove the order
  transaction is atomic.
