# Roadmap

The roadmap is staged so that trust boundaries are added before money or customer data.
Each stage has an exit criterion; later stages must not claim earlier capabilities
without evidence.

## Stage 1 — Foundation (this repository)

Delivered:

- Persian RTL storefront: home, catalogue, search/category, product detail, cart,
  checkout boundary, order status/download page, transparency page.
- Five clearly labelled demo products with original placeholder copy and generated
  previews.
- Server-authoritative order creation and a payment-provider abstraction.
- Fail-closed default payment state, development-only sandbox adapter, and explicit demo
  acknowledgement.
- Signed, expiring download tokens and a single delivery boundary that only serves demo
  text after server-verified demo payment.
- Gated admin foundation (scrypt password, HMAC session, rate limiting, audit entries).
- Validation, security headers, error handling, documentation, and 85 automated tests.
- Verified lint, typecheck, test, build, and manual smoke tests.

Exit criteria: met for a demo foundation. Not a production store.

## Stage 2 — Real payment verification and durable storage

- Select an authorised Iranian provider with the repository owner (business decision).
- Add a transactional database with migrations, backups, and a unique order constraint.
- Implement a real `PaymentProvider`: initiation, callback/query verification, signature
  or authority validation, amount/currency comparison, and idempotency.
- Add a payment record table with provider reference, verified amount, timestamps, and
  reconciliation state.
- Add callback rate limits, replay protection, alerts for mismatches, and a daily
  reconciliation job.
- Replace in-memory rate limiting with shared storage; add admin MFA.
- Add an automated browser E2E test against the provider's sandbox.

Exit criteria: a sandbox payment can be verified end-to-end, a duplicate callback is
harmless, and an unpaid order can never receive a download.

## Stage 3 — Secure file storage and delivery

- Move product files to private object storage (no public bucket, no permanent URL).
- Stream downloads through the application or issue short-lived provider-signed URLs.
- Add checksum/version records, malware scanning, and licence files.
- Add per-order entitlement records and revoke/rotate delivery links on refund.
- Add download audit logs and abuse alerts.
- Replace the demo text delivery with real files only after the paid flow is verified.

Exit criteria: a verified paid order can download the correct file, and no other request
can obtain it.

## Stage 4 — Customer accounts, support, and operations

- Customer signup/login, email verification, password recovery, order history, and
  re-download from the account.
- Transactional email for order confirmation and delivery notices.
- Support intake, refund workflow, and policy pages (terms, privacy, refunds).
- Invoicing/tax handling as required by the owner's jurisdiction and provider.
- Admin audit UI and role separation.

Exit criteria: a customer can recover access and support can resolve a refund with an
audit trail.

## Stage 5 — Analytics, SEO, and reliability

- Consent-aware product analytics and conversion funnels.
- Real SEO for legitimate products: canonical URLs, structured data, sitemap, metadata,
  and content quality review.
- Performance budgets, image optimisation, and Core Web Vitals monitoring.
- Error tracking, uptime checks, structured logs, and alerting.
- Backup/restore drills and a documented incident response process.

Exit criteria: measurable reliability targets and a reviewed production launch.

## Stage 6 — AOS operations agent (later, scoped, not always-on)

AOS is **not part of stage 1** and must not be presented as a running service. When the
store has real traffic and real operations, a scoped operations agent can be evaluated:

- Human-approved actions only; no autonomous refunds, price changes, or payment status
  changes.
- Least-privilege service credentials and a full audit trail.
- Explicit allowlists for the systems it may read or change.
- Clear kill switch, rate limits, and escalation to a human.
- Separate staging evaluation before any production access.
- No always-on claim unless monitoring and on-call ownership exist.

Exit criteria: a documented, audited pilot with a human owner and a rollback plan.

## Explicit non-goals for now

- Fake payment success, fake provider callbacks, or fabricated transaction records.
- Real product files or copyrighted assets without an owner-provided licence.
- Marketing claims that the store is live, profitable, or compliant.
- Always-on autonomous operations.
