# Security

This document states what is protected, how, what was fixed in Stage 2, and what is
still not safe for production. Nothing here claims a real payment provider or real
product files exist.

## Trust boundary

| Actor | May | Must never |
| --- | --- | --- |
| Browser | Choose products and quantities, submit customer contact, open its own order with its access token | Set a price, a total, a payment status, or a download right |
| Payment provider (future) | Deliver a signed callback claiming an amount/currency/reference | Cause a settlement without a registered verifier and a matching stored attempt |
| Admin | Change demo prices/visibility, fulfil a settled order, cancel an unpaid order, revoke entitlements | Mark an order paid, read files without an entitlement |
| Server | Price, persist, settle, deliver | Trust any of the above without verification |

## Controls in place

**Authentication and session**

- Admin is fail-closed: requires both a valid `scrypt$...` password hash and a session
  secret of at least 32 characters. Either missing ⇒ no login, no admin route.
- Password comparison is timing-safe; login is rate-limited per IP; the cookie is
  HttpOnly, SameSite=Strict, Secure in production, HMAC-signed, 8-hour expiry.
- Every admin server action re-checks the session itself; the layout guard is not the
  only control.

**Order access**

- The order access token is random (32 bytes), returned once, and stored only as a
  SHA-256 hash. Comparison uses `timingSafeEqual` over equal-length buffers.
- The order page/API requires the signed order-access cookie or the `x-order-token`
  header. Order reads are sanitized: no customer PII, no token hash, no internal id.

**Pricing and availability**

- Prices are always read from the database inside the order transaction.
- Products are locked `FOR SHARE` during order creation so an admin price/visibility
  change cannot interleave with the price read.
- The client cannot submit a price; the Zod schema does not accept one.

**Payment state**

- `payment_attempts` binds provider, order, amount, currency, and mode.
- Settlement requires: same provider, equal amount **and** currency versus both the
  attempt and the order, order still `awaiting_payment`, and attempt not already settled.
- Duplicate callbacks return success without a second status change or entitlement; the
  `(attempt_id, dedupe_key)` unique index makes replays observable.
- Amount mismatch is recorded as a failed attempt, a `amount_mismatch` event, and an
  audit entry; the order stays unpaid.
- `paid` cannot be written while `isLivePaymentEnabled()` returns `false` (it is
  hard-coded to `false`, not a flag).
- Every order transition bumps `state_version` and is guarded by
  `WHERE state_version = ...`, so lost updates fail instead of overwriting.

**Delivery**

- Download requires: valid HMAC token, unexpired, existing order, settled payment state,
  and an **active database entitlement** for that exact product.
- Revoking an entitlement invalidates every outstanding link immediately.
- No storage path, bucket name, or permanent URL is ever returned. Private reads go
  through an adapter whose local implementation confines resolved paths to the base
  directory (a key like `../x` returns `404`).
- With no storage configured, real delivery fails closed with `503`; only demo text is
  served, labelled with `X-Demo-Content: true`.

**HTTP boundary**

- Request bodies are capped while streaming (16 KB), so a chunked body without
  `content-length` cannot bypass the limit.
- `Content-Type` is enforced (`application/json` for JSON APIs; JSON or
  `application/x-www-form-urlencoded` for callbacks).
- Same-origin checks apply to browser-facing state-changing routes. The provider callback
  intentionally does not use it: trust comes from the verifier plus attempt binding.
- Rate limits per IP and route; error bodies contain a stable code and a Persian message,
  never a stack trace or SQL.
- Security headers: CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`, `noindex` defaults.

## Audit of Stage 1 and what changed

| Finding | Severity | Status in Stage 2 |
| --- | --- | --- |
| JSON store used a process-local mutex and read-modify-write; concurrent requests could lose orders, and a crash mid-write could corrupt the file | High | **Fixed** — PostgreSQL transactions with row locks; no JSON path remains |
| Downloads were authorised by order status plus the item snapshot, with no per-product entitlement record | High | **Fixed** — `download_entitlements` with unique `(order, product)` and revocation |
| Demo payment confirmation was not idempotent; a retry after the state change returned an error | Medium | **Fixed** — repeated confirmation returns `200 {duplicate:true}` with no new rows |
| Rate-limiter bucket table was cleared wholesale when full, so a flood of unique keys reset every other limit | Medium | **Fixed** — expired-then-oldest eviction; regression test added |
| Request size cap trusted `content-length`, so a chunked body bypassed it | Medium | **Fixed** — streaming byte cap with a test |
| Money would have been `integer` in the database; the largest allowed price × maximum quantity overflows `int4` | Medium | **Fixed** — `bigint` money columns plus a test at 10,000,000,000 Toman |
| `isUniqueViolation` did not unwrap Drizzle's error wrapper, so the order-number retry could never trigger | Medium | **Fixed** — cause-chain inspection plus a unit test |
| No payment attempt/event model, so callbacks could not be bound or audited | Medium | **Added** — attempt lifecycle, events, callback contract (still no provider) |
| Admin price change could interleave with order creation | Medium | **Fixed** — `FOR SHARE` product locks during order creation |
| No private storage abstraction; delivery could only produce demo text | Low | **Added** — adapter + local implementation, fail-closed when unconfigured |

## Remaining risks (accepted for this stage)

1. **No real payment provider.** Callback verification is a contract with an empty
   registry. Any real gateway integration must be reviewed against
   `docs/PAYMENTS.md` before it is enabled.
2. **In-memory rate limiting.** Per process, resets on restart, and a distributed flood
   is only partially mitigated. Multi-instance deployments need shared storage.
3. **Single PostgreSQL instance.** No replication, failover, pooler, or backup/restore
   runbook is configured or tested. Treat the database as a single point of failure.
4. **Audit log is mutable.** It is append-only by convention, not by database grants or
   WORM storage. A privileged database user can alter it.
5. **Stateless download tokens.** They cannot be individually revoked before expiry; the
   entitlement check on every request is the compensating control.
6. **Order access is a bearer token in a cookie.** Anyone with the link and cookie can
   read the order for two hours. There is no customer account, email verification, or
   recovery flow.
7. **Local private storage only.** No object storage, no virus scanning, no per-file
   encryption, no CDN authorisation. Files must live outside `public/`.
8. **PII retention.** Customer name/email/phone/note are stored indefinitely; there is no
   deletion or export workflow yet.
9. **CSP still allows `unsafe-inline`** for Next.js bootstrap scripts; nonce-based CSP is
   future work.
10. **No CI pipeline.** Lint/typecheck/test/build were run manually in this environment.
11. **No secret rotation procedure** and no KMS. Secrets are environment variables.
12. **Origin check is not a CSRF token.** It blocks common cross-site form posts but is
    not a substitute for a token-based CSRF defence on cookie-authenticated mutations.

## Production checklist (not yet satisfied)

- [ ] Choose and integrate a real provider, with signature verification and sandbox
      credentials (owner decision, see `docs/PAYMENTS.md`).
- [ ] Implement `isLivePaymentEnabled()` deliberately and add a live-mode integration test
      against the provider sandbox.
- [ ] Configure private object storage, upload real files, and add virus scanning.
- [ ] Move rate limiting and admin session state to shared storage.
- [ ] Managed PostgreSQL with backups, PITR, least-privilege roles, and TLS.
- [ ] Restrict the audit table with database grants; ship logs to external storage.
- [ ] Add a CSRF token for cookie-authenticated admin mutations.
- [ ] Nonce-based CSP; remove `unsafe-inline`.
- [ ] PII retention/deletion policy and a privacy notice.
- [ ] CI running lint, typecheck, tests (with a PostgreSQL service), and build.
- [ ] Error monitoring, uptime checks, and an incident runbook.
- [ ] Legal review of product licences and storefront claims.
