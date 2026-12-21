<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:project-memory -->

# Project memory — digital-products-store

## What this repository is

A Persian RTL storefront (Next.js 16 App Router + TypeScript + Tailwind 4) with a
transactional PostgreSQL commerce core (Drizzle ORM). It is still **demo-first**: no real
payment provider, no real product files, no customer accounts, no deployment. Read
`README.md` and `docs/` before changing behavior.

## Commands

```bash
npm install
npm run dev          # development; needs DATABASE_URL + demo env in .env.local
npm run lint         # ESLint (must stay at 0 errors)
npm run typecheck    # tsc --noEmit
npm test             # Vitest; DB suites skip without TEST_DATABASE_URL
npm run build        # production build (also type-checks)
npm run check        # lint + typecheck + test + build
npm run gen:secret   # 48-byte base64url secret
npm run admin:hash   # scrypt password hash (interactive preferred)
npm run db:generate  # drizzle-kit generate + strip "public". qualifiers
npm run db:migrate   # apply migrations + seed demo catalogue
npm run db:seed      # insert demo catalogue only
```

## Architecture rules

- PostgreSQL is the only persistence layer; there is no JSON fallback. A missing
  `DATABASE_URL` must produce an explicit "database not configured" state, never a fake
  store.
- Server is authoritative for prices, product availability, order status, and delivery.
  Never accept a price or payment status from the browser.
- Every commerce mutation runs in a transaction (`lib/orders/*`), with row locks and
  `state_version` guards. Do not add read-modify-write outside a transaction.
- `lib/payment` is the only place payment providers live. `NotConfiguredPaymentProvider`
  must remain the default; the mock adapter must stay gated by `DEMO_PAYMENTS_ENABLED`
  and `NODE_ENV !== 'production'`.
- No code path may set `paid`. Demo flows use `demo_paid` with `payment.demo = true`.
  `isLivePaymentEnabled()` must stay `false` until a real adapter is reviewed.
- Delivery goes through `lib/delivery.ts` and `app/api/downloads/[token]/route.ts`, and
  requires an active `download_entitlements` row. Never expose storage paths or permanent
  URLs.
- Order access tokens are stored only as SHA-256 hashes; compare with `timingSafeEqual`.
- Admin is fail-closed: requires both `ADMIN_PASSWORD_HASH` and
  `ADMIN_SESSION_SECRET`. Every server action must call `getAdminSession()` itself.
- All mutations use Zod schemas in `lib/validation.ts` and bounded body parsing in
  `lib/http.ts`.

## UI conventions

- Persian copy, RTL (`<html lang="fa" dir="rtl">`), mobile-first.
- Prices are integer Toman; format with `formatToman` / `formatNumberFa`.
- Demo products must stay clearly labelled (name includes «نمونه», badge, licence text).
- Keep accessibility: semantic landmarks, labels, focus styles, `aria-live` for errors.
- Never claim real payment, real files, real customers, or production readiness in UI.

## Testing notes

- Unit/component tests need no database. Integration tests live in `tests/db/` and need
  `TEST_DATABASE_URL`; each file creates and drops its own schema (`tests/helpers/db.ts`).
- Route handlers are imported directly (see `tests/db/payments-db.test.ts`).
- Component tests use jsdom via a `// @vitest-environment jsdom` docblock and call
  `cleanup()` after each test.
- Never point `TEST_DATABASE_URL` at a database whose `public` schema holds real data.

## Gotchas

- `next dev` regenerates the two Next.js blocks at the top of this file. Keep them.
- `next start` forces production mode, so demo payments are ignored even if the flag is
  set. This is intentional and tested.
- `.env.local`, `.next/`, `node_modules/`, and private storage directories are gitignored.
- `npm run db:generate` strips `"public".` from generated SQL so migrations can run in a
  test schema. Do not hand-edit migrations without that step.
- Drizzle wraps driver errors, so `lib/db/errors.ts` walks the `cause` chain. Do not read
  `error.code` directly.
- Development CSP allows `unsafe-eval` for React; production does not.

<!-- END:project-memory -->
