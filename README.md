# AURORA Tools — ابزارهای آنلاین کسب‌وکار

A Persian-first, RTL, mobile-first toolbox for Iranian sellers and small businesses.

## Product scope

The current branch adds ten dedicated browser-based tools with individual SEO landing pages:

1. Price and profit calculator
2. Invoice / pro-forma builder with print-to-PDF
3. Product description writer (template-based)
4. Instagram caption builder (template-based)
5. On-page content SEO checker
6. Image compressor (WebP/JPEG, processed in browser)
7. CSV cleaner (quoted CSV parsing, blank/duplicate row handling)
8. UTM campaign URL builder
9. Stock reorder planner
10. Iranian mobile number normalizer

Tool routes use readable slugs under `/tools/`. See `docs/TOOLBOX.md` for current behavior and limitations.

## Design

- Deep navy / near-black interface with electric blue and cyan accents.
- Persian RTL typography and mobile-first layouts.
- Dedicated page metadata, canonical paths, Open Graph metadata, robots rules and sitemap.
- Search indexing remains disabled until `NEXT_PUBLIC_SITE_URL` is set to the final public HTTPS origin.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript strict mode
- Tailwind CSS 4
- PostgreSQL + Drizzle ORM for order persistence
- Zod validation
- Vitest
- ZarinPal provider adapter (sandbox and live configuration gates)

## Local development

Prerequisites: Node.js 20.9+, npm, PostgreSQL 14+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

For the legacy demo checkout, set `DEMO_PAYMENTS_ENABLED=true` and `PAYMENT_PROVIDER=mock` in development. For ZarinPal sandbox testing, set a sandbox Merchant ID, a publicly reachable callback origin, `PAYMENT_PROVIDER=zarinpal`, and `ZARINPAL_SANDBOX=true`.

Run checks:

```bash
npm run check
```

## Payment safety

The ZarinPal adapter converts stored Toman amounts to Rial, creates a provider payment request, verifies the callback server-to-server, binds the Authority to a stored payment attempt, and uses the existing transactional idempotent settlement path.

Live payments are blocked by default. They require a valid Merchant ID, public HTTPS origin, production environment, `ZARINPAL_SANDBOX=false`, and explicit `ENABLE_LIVE_PAYMENTS=true`. Never commit credentials. See `docs/PAYMENTS.md`.

**Important:** this branch is a development build, not a launched business. The current legacy catalogue still contains demo products; real payments must remain disabled until real tool plans/products, terms, refunds, customer access and owner credentials are completed and tested. No real payment has been run from this repository.

## Current limitations

- No customer account or subscription entitlement system yet.
- Tool operations currently run in the browser; advanced cloud features and secure paid access are not implemented.
- No live Merchant ID or sandbox account has been supplied or tested.
- No production domain or deployment target has been configured.
- No claim is made that the code has passed a local build or browser QA in this environment.
