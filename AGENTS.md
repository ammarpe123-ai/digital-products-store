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

A Persian RTL storefront foundation (Next.js 16 App Router + TypeScript + Tailwind 4).
It is a **demo-first** stage: no real payment provider, no real product files, no
customer accounts, no deployment. Read `README.md` and `docs/` before changing behavior.

## Commands

```bash
npm install
npm run dev          # development; demo adapter requires .env.local
npm run lint         # ESLint (must stay at 0 errors)
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit + component + API route tests
npm run build        # production build (also type-checks)
npm run check        # all of the above in sequence
npm run gen:secret   # 48-byte base64url secret
npm run admin:hash   # scrypt password hash (interactive preferred)
```

## Architecture rules

- Server is authoritative for prices, product availability, order status, and delivery.
  Never accept a price or payment status from the browser.
- `lib/payment` is the only place payment providers live. `NotConfiguredPaymentProvider`
  must remain the default; the mock adapter must stay gated by `DEMO_PAYMENTS_ENABLED`
  and `NODE_ENV !== 'production'`.
- No code path may set `paid`. Demo flows use `demo_paid` with `payment.demo = true`.
- Delivery goes through `lib/delivery.ts` and `app/api/downloads/[token]/route.ts`.
  Never expose storage paths, permanent URLs, or files before server verification.
- Order access tokens are stored only as SHA-256 hashes; compare with `timingSafeEqual`.
- Admin is fail-closed: requires both `ADMIN_PASSWORD_HASH` and
  `ADMIN_SESSION_SECRET`. Every server action must call `getAdminSession()` itself.
- All mutations use Zod schemas in `lib/validation.ts` and bounded JSON parsing in
  `lib/http.ts`.

## UI conventions

- Persian copy, RTL (`<html lang="fa" dir="rtl">`), mobile-first.
- Prices are integer Toman; format with `formatToman` / `formatNumberFa`.
- Demo products must stay clearly labelled (name includes «نمونه», badge, licence text).
- Keep accessibility: semantic landmarks, labels, focus styles, `aria-live` for errors.
- Never claim real payment, real files, real customers, or production readiness in UI.

## Testing notes

- Use `vi.stubEnv` and a temp `DATA_DIR` for order/route tests; clean up temp directories.
- Route handlers are imported directly (see `tests/api-checkout.test.ts`).
- Component tests use jsdom via a `// @vitest-environment jsdom` docblock and call
  `cleanup()` after each test.
- Never test against the developer's real `.data` directory.

## Gotchas

- `next dev` regenerates the two Next.js blocks at the top of this file. Keep them.
- `next start` forces production mode, so demo payments are ignored even if the flag is
  set. This is intentional and tested.
- `.data/`, `.env.local`, `.next/`, and `node_modules/` are gitignored.
- The JSON store is single-process only; do not claim multi-instance safety.
- Development CSP allows `unsafe-eval` for React; production does not.

<!-- END:project-memory -->
