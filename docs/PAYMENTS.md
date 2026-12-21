# Payments

**Status: no real payment provider is integrated.** Checkout returns
`503 PAYMENT_NOT_CONFIGURED` unless the development sandbox adapter is enabled, and the
sandbox can never run in production. No code path can set an order to `paid`.

## What exists today

```text
lib/payment/types.ts        PaymentProvider, PaymentInitiation, PaymentVerification
lib/payment/index.ts        createPaymentProvider(), isLivePaymentEnabled() -> false
lib/payment/mock.ts         MockSandboxPaymentProvider (development only)
lib/payment/not-configured.ts  Fails closed everywhere else
lib/payment/callbacks.ts    Callback verifier registry (empty by default)
lib/orders/payments.ts      Attempt lifecycle, settlement, entitlements
app/api/payment/callback/[provider]/route.ts   Provider callback endpoint
```

The sandbox adapter is selected only when all of these hold:
`NODE_ENV !== 'production'`, `DEMO_PAYMENTS_ENABLED=true`, and `PAYMENT_PROVIDER=mock`.
Anything else falls back to `NotConfiguredPaymentProvider`.

## Attempt lifecycle

```text
pending ──initiate() ok──▶ initiated ──verified callback──▶ verified
   │                          │
   ├──initiate() failed──▶ failed (order cancelled, audited)
   └──callback mismatch──▶ failed (order stays awaiting_payment, audited)

pending/initiated + order no longer awaiting_payment ──▶ rejected (INVALID_STATE)
verified + duplicate callback ──▶ duplicate_ignored event, no state change
```

Every attempt stores `provider_id`, `mode`, `amount_toman`, `currency`, `demo`, and a
unique `idempotency_key` (`init:<order>:<provider>:<total>:<currency>`). Every event is
stored in `payment_events` with a `(attempt_id, dedupe_key)` uniqueness rule.

## Rules a real adapter must satisfy

1. **Amount and currency are verified server-side.** The adapter must return the amount
   and currency it verified from the provider, not from the request body. Settlement
   compares them against the stored attempt *and* the order total.
2. **The reference must bind to a stored attempt.** `findAttempt({reference})` is the
   only supported lookup. An unknown reference is acknowledged (`200 matched:false`) and
   must never create an order or entitlement.
3. **Signature/status verification happens before settlement.** The verifier receives the
   raw body, parsed fields, and headers. It must reject bad signatures, unsuccessful
   statuses, and replays from another merchant account.
4. **Idempotency is mandatory.** Duplicate callbacks must return success without a second
   status change or entitlement; the database enforces this.
5. **No `paid` without live mode.** `settlePaymentAttempt` refuses any verification with
   `demo: false` while `isLivePaymentEnabled()` returns `false`. Enabling live payments is
   a code change plus a reviewed integration test, not an environment flag.
6. **Callback endpoint stays fail-closed.** With no registered verifier, the route
   returns `503` and performs no database write.
7. **Never trust the browser.** The redirect back to the storefront is a UX hint only;
   the order page keeps showing "awaiting payment" until the server-side settlement
   succeeds.

## Adding a provider (when the owner decides)

```ts
// lib/payment/<provider>.ts
export class MyProvider implements PaymentProvider {
  readonly id = 'my-provider';
  readonly mode = 'live' as const;
  readonly demo = false;

  async initiate({ order }) { /* create payment, return redirect URL + reference */ }
  async verify({ order })   { /* optional: verify a redirect query server-side */ }
}

// lib/payment/callbacks.ts (at import time)
registerPaymentCallbackVerifier({
  providerId: 'my-provider',
  async verify({ rawBody, fields, headers, findAttempt }) {
    // 1. verify signature over rawBody
    // 2. read status, reference, amount, currency from the verified payload
    // 3. findAttempt({ reference }) and compare amount/currency/order
    return { ok: true, value: { providerId: 'my-provider', demo: false, ... } };
  },
});
```

Then, in `createPaymentProvider`, select the adapter only when its credentials are
present, and implement `isLivePaymentEnabled` to return `true` only when they are. Add an
integration test against the provider's sandbox before enabling it for real traffic.

## Owner decisions and credentials required

Nothing below can be guessed. Each item blocks real payments:

1. **Provider selection.** Which Iranian gateway (and which product/plan) is contracted?
2. **Credentials.** Merchant/terminal id, API key, and webhook signing secret, supplied
   through the deployment secret store — never committed, never pasted into chat.
3. **Callback URL and network access.** The public HTTPS URL the gateway will call, and
   whether the deployment can receive inbound requests from the gateway.
4. **Signature specification.** The exact signing algorithm, header/field names, and
   replay window for that provider's callback.
5. **Currency and rounding.** IRT (Toman) vs IRR (Rial) as stored by the gateway, and how
   the gateway reports amounts, so the amount comparison is exact.
6. **Payment statuses.** Which provider statuses mean success, pending, cancelled, and
   failed, and whether a "verified" step (for example a separate confirm call) is needed.
7. **Settlement/refund policy.** When money is considered settled, refund rules, and who
   may revoke a download entitlement.
8. **Sandbox account.** Test credentials and test cards for integration testing.
9. **Tax/invoice requirements.** Whether prices include tax and what receipt the customer
   must receive.

Until these are answered, the honest state is: **checkout is disabled in production and
demo payment is clearly labelled as a simulation.**
