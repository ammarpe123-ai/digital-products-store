# Payments

## Current state

**No real Iranian payment provider is integrated.** Checkout is disabled by default and
production ignores the demo flag. The only payment adapter in this repository is a
sandbox used for local development.

This is intentional: faking a provider, a callback, or a successful transaction would
create false evidence about money movement and digital delivery.

## Provider abstraction

`lib/payment/types.ts` defines the contract:

```ts
export interface PaymentProvider {
  readonly id: PaymentProviderId;
  readonly mode: 'sandbox' | 'live' | 'disabled';
  readonly demo: boolean;
  initiate(input: { order: Order; accessToken: string }):
    Promise<PaymentResult<PaymentInitiation>>;
  verify(input: { order: Order; accessToken: string }):
    Promise<PaymentResult<PaymentVerification>>;
}
```

- `PaymentResult` is a discriminated result, not an exception. A failure carries
  `PAYMENT_NOT_CONFIGURED` or `PAYMENT_FAILED`.
- `createPaymentProvider(config)` returns the sandbox adapter only when all of these are
  true: `PAYMENT_PROVIDER=mock`, `DEMO_PAYMENTS_ENABLED=true`, and
  `NODE_ENV !== 'production'`. Otherwise it returns `NotConfiguredPaymentProvider`, which
  fails every operation closed.
- The checkout route checks for a configured provider **before** creating an order, so a
  disabled payment setup cannot leave unpaid orders behind.

## Sandbox adapter rules

- Visible only in development, behind an explicit flag.
- Requires the customer to acknowledge that no money moves.
- Uses the order access token and `awaiting_payment` state as a server-side check.
- Sets `demo_paid`, never `paid`.
- The confirmation page and order page both display a persistent demo warning.
- The delivered file is a text placeholder, not a product.

## Selecting a real provider

Choosing a provider is a **business decision for the repository owner**, not something
this codebase can decide. Examples that exist in the Iranian market include Zarinpal,
Zibal, IDPay, NextPay, Pay.ir, and direct bank gateways such as Sadad, Saman, Mellat,
Parsian, and Behpardakht. Their availability, contracts, fees, APIs, settlement terms,
and compliance requirements change; evaluate them independently and do not treat this
list as an endorsement or an integration claim.

Before writing code, the owner should confirm:

- The provider is authorised for the owner's legal entity and product category.
- The contract covers digital goods, refunds, and settlement to the owner's account.
- Sandbox/test credentials are available.
- The provider documents a server-to-server verification method (callback or query API),
  signature/authority semantics, and idempotency behaviour.
- The provider supports the required currency (Iranian Rial/Toman) and amount format.

## Integration checklist

A real adapter is only complete when all of the following are implemented and tested.

### Initiation

1. Create the order on the server with an unguessable id and a server-calculated amount.
2. Call the provider's initiation API server-to-server over TLS with the owner's
   credentials.
3. Store the provider reference/authority, amount, currency, and a pending payment record
   before redirecting.
4. Redirect the customer to the provider's hosted page. Never collect card data in this
   application.
5. Never accept an amount, currency, or product list from the browser.

### Callback verification

1. Treat every callback as untrusted input, even when it looks successful.
2. Verify the provider signature or perform a server-to-server status query using the
   stored authority/reference.
3. Compare the verified amount and currency with the stored order total.
4. Confirm the order is still in a state that can be paid, and make the transition
   idempotent (a repeated callback must not create a second paid event or a second
   entitlement).
5. Use a database transaction or equivalent atomic operation for the status change,
   payment record, and audit entry.
6. Store the provider transaction id, verification timestamp, and raw verification result
   needed for reconciliation. Do not store card data.
7. Redirect the customer to an order page; do not issue download links from the callback
   itself.
8. Return a provider-specific acknowledgement quickly; do not perform slow work in the
   callback.

### Failure and reconciliation

- Handle cancellation, timeout, duplicate callback, amount mismatch, signature failure,
  and provider outage explicitly.
- Reconcile pending orders against the provider daily and resolve mismatches manually
  with an audit trail.
- Never mark an order paid because a customer says so, because a URL contains
  `success=true`, or because a browser redirect occurred.
- Implement refunds and partial refunds only after the provider's process and the owner's
  policy are documented.

### Operational requirements

- Store credentials in a secrets manager or the hosting platform's encrypted environment,
  never in the repository.
- Use separate sandbox and production credentials.
- Log payment events with order number and provider reference, but never full credentials
  or card data.
- Alert on verification failures, amount mismatches, and a growing backlog of pending
  payments.
- Document the provider's IP ranges and callback allowlist if applicable.

## Proposed configuration shape

Do not add values until a provider is selected. A future adapter should read only the
variables it needs, for example:

```dotenv
PAYMENT_PROVIDER=<provider-name>
PAYMENT_MERCHANT_ID=
PAYMENT_API_KEY=
PAYMENT_CALLBACK_URL=https://<production-host>/api/payment/<provider>/callback
```

All of these must be validated at startup. Missing or malformed values should disable
checkout, not fall back to a sandbox or a fake success.

## Status mapping

| Provider outcome | Internal state | Delivery allowed |
| --- | --- | --- |
| Initiated, not verified | `awaiting_payment` | No |
| Verified success, amount matches | `paid` | Yes |
| Verified success, demo adapter | `demo_paid` | Yes, demo text only |
| Failed / cancelled | `cancelled` or remains pending | No |
| Amount mismatch / invalid signature | Pending + alert | No |

## Testing strategy

- Unit-test the adapter with recorded sandbox responses and tampered signatures.
- Integration-test the callback route with duplicate, out-of-order, and mismatched
  callbacks.
- Test that an unpaid order can never obtain a valid download token.
- Test that a paid order remains downloadable only while the order state is valid.
- Run a sandbox end-to-end test with the provider's test accounts before production.
- Keep the mock adapter for local UI work, but never enable it in production.

## Go-live gate

Do not enable real checkout until the provider contract, verified callback, idempotency,
amount checks, reconciliation, refund policy, secrets management, monitoring, and a
security review are all complete. The current code is deliberately on the safe side of
that gate.
