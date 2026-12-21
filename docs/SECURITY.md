# Security

## Scope and status

This document describes the controls implemented in stage 1 and the work required before
handling real money or customer data. Stage 1 is a demo foundation. It has not been
independently penetration-tested and must not be treated as production-ready.

## Assets to protect

- Customer names, emails, phone numbers, and order history.
- Order access tokens and download tokens.
- Admin password hash, session secret, download signing secret.
- Product files (not present yet) and licence material (not present yet).
- Integrity of order status, especially the distinction between `paid` and `demo_paid`.

## Threat model

| Actor | Capability | Primary controls |
| --- | --- | --- |
| Anonymous internet user | Browse, submit forms, call APIs | Validation, rate limits, server pricing, fail-closed payment |
| Attacker with a stolen order link | Guess/enumerate order numbers or tokens | 128-bit access tokens, SHA-256 storage, timing-safe compare, generic 404s |
| Payment attacker | Replay or forge a success callback | No real callback yet; future work must verify signatures and amounts server-side |
| Attacker with admin password | Log in and mutate orders/products | scrypt hashing, login throttling, HttpOnly/SameSite cookie, audit log, no manual paid status |
| Scraper / abuser | Enumerate downloads or spam checkout | Signed expiring tokens, entitlement checks, per-IP rate limits |
| Insider / operator | Read local JSON data | File mode `0600`, directory `0700`, no secrets in the file |

## Controls implemented

### Secrets and configuration

- All credentials come from environment variables. No secret is committed, and
  `.env.local` is gitignored.
- `ADMIN_SESSION_SECRET` and `DOWNLOAD_SIGNING_SECRET` must be at least 32 characters.
  Invalid values disable the corresponding feature.
- Admin requires **both** a valid scrypt hash and a session secret. Otherwise login is
  disabled and protected routes redirect.
- In development only, a missing download secret produces an ephemeral random secret and
  a visible warning. In production, downloads stay disabled.
- Demo payments require an explicit flag **and** `NODE_ENV !== 'production'`; the
  production build ignores the flag.

### Admin authentication

- Password hashing: `scrypt` with `N=16384`, `r=8`, `p=1`, 64-byte derived key, 16-byte
  random salt, stored as `scrypt$N$r$p$salt$hash`.
- Verification uses `timingSafeEqual`; malformed or hostile cost parameters fail closed.
- Sessions are HMAC-SHA256 signed payloads (`sub`, `iat`, `exp`, `nonce`) with an 8-hour
  lifetime. Verification uses Web Crypto and rejects malformed, expired, future-issued,
  or tampered tokens.
- Cookie flags: `HttpOnly`, `SameSite=Strict`, `Secure` in production, `Path=/`.
- Login attempts: 5 per 15 minutes per IP in memory; a successful login clears the bucket.
- Admin mutations use Next.js server actions, which enforce same-origin requests, and
  each action re-checks the session before writing.
- Admin pages and APIs are `noindex`; `/admin` is disallowed in `robots.txt`.

### Checkout and payment

- The server never trusts client prices. It reloads the catalogue, validates product
  availability, clamps quantities, and recomputes totals.
- When no provider is configured, checkout returns `503` **before** creating an order.
- The sandbox adapter requires the demo flag and a non-production environment, verifies
  the order access token and `awaiting_payment` state, and produces `demo_paid`.
- No code path sets `paid`. A future real provider must implement verified callbacks and
  idempotency; see `docs/PAYMENTS.md`.
- Checkout is rate-limited to 10 requests per 10 minutes per IP; the sandbox completion
  endpoint is limited to 15 per minute per IP.

### Digital delivery

- Download URLs contain an HMAC-SHA256 token over `{version, orderNumber, productId,
  expiry}`. Tokens expire after 15 minutes.
- The route re-validates the signature and expiry, reloads the order, requires
  `paid`/`fulfilled` or demo-paid, and checks that the product belongs to the order.
- No file path, bucket name, or permanent URL is exposed. Responses use `no-store`,
  `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex`, and, for demo files,
  `X-Demo-Content: true`.
- The current delivery implementation only generates a demo text file.

### Input, errors, and transport

- Zod schemas validate every mutation; product ids are restricted to a safe slug pattern.
- JSON content type is required, bodies are limited to 16 KiB, and invalid JSON returns
  `400`.
- State-changing routes check the `Origin` header when present.
- Errors return stable codes and Persian messages without stack traces, SQL, paths, or
  secret values. Unexpected errors are logged server-side with a short message.
- Security headers: CSP (with `frame-ancestors 'none'`, `object-src 'none'`), nosniff,
  `X-Frame-Options: DENY`, strict-origin-when-cross-origin referrer policy, restrictive
  permissions policy, and `poweredByHeader: false`.
- Demo storefront metadata is `noindex, nofollow` to avoid indexing fictional products.

## Known security limitations

- **Single-instance storage:** JSON writes are serialized only inside one process. Two
  instances can overwrite each other. Use a transactional database in production.
- **In-memory rate limits:** they reset on restart and are not shared between instances.
- **Proxy trust:** `x-forwarded-for` is trusted for throttling. Deploy behind a trusted
  reverse proxy that overwrites the header; otherwise attackers can rotate the value.
- **CSP:** `script-src` allows `unsafe-inline` because Next.js injects inline bootstrap
  scripts. Development also allows `unsafe-eval` for React tooling; production does not.
  A nonce-based CSP is future work.
- **Order access:** the two-hour HttpOnly cookie is a temporary mechanism, not a customer
  account. There is no recovery, device management, or revocation list. Download tokens
  are stateless and expire naturally.
- **Data at rest:** JSON files are mode `0600` but not encrypted. Disk-level encryption
  and a secrets manager are deployment responsibilities.
- **No email verification:** customer emails are not verified and no email is sent.
- **No fraud controls:** no velocity checks beyond basic IP limits, no blocklists, no
  reconciliation with a provider.
- **No audit UI:** audit entries are stored but not yet displayed in the admin panel.

## Required before real sales

1. Replace JSON storage with a transactional database, migrations, backups, and a unique
   constraint on order numbers.
2. Select and contract an authorised Iranian payment provider. Implement server-side
   initiation and callback verification, amount/currency checks, idempotency, replay
   protection, and daily reconciliation.
3. Store real product files in private object storage. Stream through the application or
   issue provider-signed URLs with short TTLs. Add malware scanning, checksum/version
   records, and licence files.
4. Add customer accounts with email verification, order history, and a recovery flow.
5. Move rate limiting and sessions to shared storage; add admin MFA and per-action audit
   review.
6. Add HTTPS/HSTS at the edge, a nonce-based CSP, trusted proxy configuration, and
   monitoring/alerting for failed logins, payment mismatches, and download abuse.
7. Publish terms, privacy, refund, and support policies; complete any provider/KYC and
   tax obligations.
8. Commission an independent security review before launch.

## Secret generation and rotation

```bash
npm run gen:secret          # session or download secret
npm run admin:hash          # interactive password prompt preferred
```

Rotation:

1. Generate a new `ADMIN_SESSION_SECRET` and deploy it. All existing admin sessions are
   invalidated immediately.
2. Generate a new `DOWNLOAD_SIGNING_SECRET` and deploy it. Existing download links stop
   working; order pages issue fresh links on reload.
3. Rotate the admin password by generating a new hash and replacing the old value.
4. Never reuse a secret between session signing and download signing.

## Incident response

- Rotate both signing secrets and the admin password first.
- Preserve `store.json` and server logs for investigation; do not delete evidence.
- Review `auditLog` entries and orders whose status changed unexpectedly.
- Cancel unpaid orders if integrity is in doubt. Do not mark anything as paid manually.
- If a real provider is integrated, contact it to freeze or reconcile transactions, then
  notify affected customers according to the owner's legal obligations.

## Reporting a vulnerability

The repository owner must configure a private security contact or advisory channel before
publishing this project. Do not open a public issue containing exploit details, customer
data, or credentials.
