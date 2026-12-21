# Roadmap

Each stage must end with a verified, honest state. No stage may claim a capability it
has not implemented and tested.

## Stage 1 — storefront foundation (done, PR #1 draft)

Catalogue, cart, checkout boundary, gated admin, signed download tokens, demo payment
adapter, JSON file persistence.

**Known limitation that ended the stage:** the JSON store was single-process only and
could lose or corrupt orders under concurrency. That is why Stage 2 exists.

## Stage 2 — production commerce core (this stage)

- PostgreSQL + Drizzle ORM with committed SQL migrations.
- Typed repositories for products, orders, order items, payment attempts, payment
  events, download entitlements, and the audit log.
- Transactions with row locks and `state_version` guards for order creation, payment
  initiation, settlement, admin actions, and entitlement revocation.
- Database constraints for money, quantity, currency, status, uniqueness, and
  line-total consistency.
- Provider-neutral payment attempt lifecycle, idempotency key, dedupe-keyed event trail,
  and a callback verification contract with an **empty** verifier registry.
- Private storage adapter with a path-confined local implementation; real delivery fails
  closed until storage and a verified payment exist.
- Entitlement-based delivery: the download route requires an active database row, not
  just an order status.
- Schema-per-test database isolation, plus regression tests for rollback, duplicate
  callbacks, amount mismatch, unauthorized/expired downloads, and invalid states.
- Honest documentation of remaining risks.

**Explicitly not done in Stage 2:** no real provider, no live payments, no real product
files, no customer accounts, no deployment.

## Stage 3 — real payment adapter (blocked on owner decisions)

Prerequisites are listed in `docs/PAYMENTS.md` (provider, credentials, callback URL,
signature spec, currency/rounding, statuses, refund policy, sandbox access).

Work:

- Implement one adapter with signature verification and a sandbox integration test.
- Implement `isLivePaymentEnabled()` for that adapter only.
- Add reconciliation between provider reports and `payment_attempts`.
- Wire refunds to entitlement revocation with an audit trail.
- Add provider outage/retry handling and a dead-letter review path.

Exit criteria: a sandbox payment settles exactly one order, a replay changes nothing, an
amount mismatch is refused and audited, and a refund revokes access.

## Stage 4 — production delivery

- Object storage (S3-compatible or provider-specific) with server-side signed URLs.
- File upload pipeline with checksum, content-type validation, and virus scanning.
- Per-file versioning so an updated file does not silently change what a customer bought.
- Download audit and per-customer limits.
- Replace the local storage adapter; keep the same interface.

## Stage 5 — customer accounts and support

- Email verification and order history.
- Access recovery without weakening the token model.
- Support inbox, refund requests, and a dispute workflow.
- PII retention/deletion policy.

## Stage 6 — operations

- Managed PostgreSQL with backups/PITR and least-privilege roles.
- Shared rate limiting, structured logging, metrics, error monitoring, uptime checks.
- CI running lint, typecheck, tests (with a PostgreSQL service), and build.
- Deployment pipeline, secret management, and an incident runbook.
- Nonce-based CSP, CSRF tokens for admin mutations.

## Stage 7 — analytics, SEO, and AOS (scoped, not always-on)

- Privacy-respecting analytics and a real SEO strategy (once the store is real).
- An AOS operations agent only as an explicitly scoped, on-demand workflow — never
  presented as an always-running service.

## Non-goals for now

- No multi-currency, no tax engine, no invoice generator.
- No marketplace/multi-vendor features.
- No mobile app.
- No claims of production readiness until Stage 3–6 exit criteria are met.
