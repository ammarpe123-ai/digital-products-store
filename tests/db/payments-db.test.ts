import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as callbackRoute } from '@/app/api/payment/callback/[provider]/route';
import { paymentAttempts } from '@/lib/db/schema';
import {
  applyAdminOrderAction,
  createOrder,
  ensurePaymentAttempt,
  getActiveEntitlement,
  getOrderByNumber,
  initiateOrderPayment,
  listAuditLog,
  listEntitlements,
  listPaymentEvents,
  markDemoPaid,
  revokeOrderEntitlements,
  settlePaymentAttempt,
  type VerifiedPayment,
} from '@/lib/orders';
import { registerPaymentCallbackVerifier, resetPaymentCallbackVerifiers } from '@/lib/payment/callbacks';
import type { PaymentProvider } from '@/lib/payment/types';
import { resetRateLimits } from '@/lib/rate-limit';
import type { Currency } from '@/lib/types';
import {
  createTestDatabase,
  isDatabaseAvailable,
  type TestDatabaseContext,
} from '../helpers/db';

const customer = { fullName: 'کاربر نمونه', email: 'buyer@example.com' };
const ORIGIN = 'http://localhost:3000';
let ctx: TestDatabaseContext;

beforeAll(async () => {
  if (isDatabaseAvailable()) ctx = await createTestDatabase();
}, 60_000);

afterAll(async () => {
  if (ctx) await ctx.cleanup();
});

beforeEach(async () => {
  if (ctx) await ctx.reset();
  vi.stubEnv('DATABASE_URL', ctx?.url ?? '');
  vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('PAYMENT_PROVIDER', 'mock');
  resetRateLimits();
  resetPaymentCallbackVerifiers();
});

async function makeOrder() {
  return createOrder(
    { items: [{ productId: 'demo-photo-preset', quantity: 2 }], customer },
    { db: ctx.db },
  );
}

function verification(overrides: Partial<VerifiedPayment> = {}): VerifiedPayment {
  return {
    providerId: 'test-gw',
    demo: true,
    reference: 'ref-1',
    amountToman: 480_000,
    currency: 'IRT',
    verifiedAt: new Date('2026-01-01T10:00:00Z'),
    ...overrides,
  };
}

async function createAttempt() {
  const { order, accessToken } = await makeOrder();
  const { attempt } = await ensurePaymentAttempt({
    orderNumber: order.orderNumber,
    accessToken,
    providerId: 'test-gw',
    mode: 'sandbox',
    demo: true,
    db: ctx.db,
  });
  return { order, accessToken, attempt };
}

describe.skipIf(!isDatabaseAvailable())('payment settlement', () => {
  it('rejects an amount mismatch, keeps the order unpaid and records the event', async () => {
    const { order, attempt } = await createAttempt();

    await expect(
      settlePaymentAttempt({
        attemptId: attempt.id,
        verification: verification({ amountToman: 1 }),
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: 'AMOUNT_MISMATCH' });

    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.status).toBe('awaiting_payment');
    expect(stored?.payment.status).toBe('none');
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(0);

    const events = await listPaymentEvents(order.orderNumber, { db: ctx.db });
    expect(events.map((event) => event.type)).toContain('amount_mismatch');

    const audit = await listAuditLog({ db: ctx.db });
    expect(audit.map((entry) => entry.action)).toContain('payment.amount_mismatch');

    const [attemptRow] = await ctx.db
      .select()
      .from(paymentAttempts)
      .where(eq(paymentAttempts.id, attempt.id));
    expect(attemptRow?.status).toBe('failed');
    expect(attemptRow?.failureCode).toBe('AMOUNT_MISMATCH');
  });

  it('binds the currency as well as the amount', async () => {
    const { attempt } = await createAttempt();
    await expect(
      settlePaymentAttempt({
        attemptId: attempt.id,
        verification: verification({ currency: 'USD' as Currency }),
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: 'AMOUNT_MISMATCH' });
  });

  it('rejects a verification from a different provider', async () => {
    const { order, attempt } = await createAttempt();
    await expect(
      settlePaymentAttempt({
        attemptId: attempt.id,
        verification: verification({ providerId: 'other-gw' }),
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER_MISMATCH' });
    expect((await getOrderByNumber(order.orderNumber, { db: ctx.db }))?.status).toBe(
      'awaiting_payment',
    );
  });

  it('refuses to set paid while no live provider is configured', async () => {
    const { order, attempt } = await createAttempt();
    await expect(
      settlePaymentAttempt({
        attemptId: attempt.id,
        verification: verification({ demo: false }),
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: 'LIVE_PAYMENT_DISABLED' });

    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.status).toBe('awaiting_payment');
    expect(stored?.payment.status).toBe('none');
  });

  it('is idempotent for sequential duplicate settlements', async () => {
    const { order, attempt } = await createAttempt();

    const first = await settlePaymentAttempt({
      attemptId: attempt.id,
      verification: verification(),
      db: ctx.db,
    });
    const second = await settlePaymentAttempt({
      attemptId: attempt.id,
      verification: verification(),
      db: ctx.db,
    });

    expect(first.duplicate).toBe(false);
    expect(first.entitlementsCreated).toBe(1);
    expect(second.duplicate).toBe(true);
    expect(second.entitlementsCreated).toBe(0);
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(1);

    const events = await listPaymentEvents(order.orderNumber, { db: ctx.db });
    expect(events.filter((event) => event.type === 'verified')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'duplicate_ignored').length).toBeGreaterThan(0);
  });

  it('settles exactly once under concurrent duplicate callbacks', async () => {
    const { order, attempt } = await createAttempt();

    const results = await Promise.all([
      settlePaymentAttempt({ attemptId: attempt.id, verification: verification(), db: ctx.db }),
      settlePaymentAttempt({ attemptId: attempt.id, verification: verification(), db: ctx.db }),
    ]);

    expect(results.filter((result) => result.duplicate)).toHaveLength(1);
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(1);
    expect(
      (await listPaymentEvents(order.orderNumber, { db: ctx.db })).filter(
        (event) => event.type === 'verified',
      ),
    ).toHaveLength(1);
  });

  it('rejects settlement for an order that is no longer awaiting payment', async () => {
    const { order, attempt } = await createAttempt();
    await applyAdminOrderAction(order.orderNumber, 'cancel', { db: ctx.db });

    await expect(
      settlePaymentAttempt({ attemptId: attempt.id, verification: verification(), db: ctx.db }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });

    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(0);
  });

  it('revokes entitlements so existing download links stop working', async () => {
    const { order, accessToken } = await makeOrder();
    await markDemoPaid(order.orderNumber, accessToken, { db: ctx.db });

    const active = await getActiveEntitlement({
      orderId: order.id,
      productId: 'demo-photo-preset',
      db: ctx.db,
    });
    expect(active).not.toBeNull();

    const revoked = await revokeOrderEntitlements({
      orderNumber: order.orderNumber,
      reason: 'test refund',
      db: ctx.db,
    });
    expect(revoked).toBe(1);
    expect(
      await getActiveEntitlement({
        orderId: order.id,
        productId: 'demo-photo-preset',
        db: ctx.db,
      }),
    ).toBeNull();
    expect(
      await revokeOrderEntitlements({
        orderNumber: order.orderNumber,
        reason: 'again',
        db: ctx.db,
      }),
    ).toBe(0);
  });
});

describe.skipIf(!isDatabaseAvailable())('payment initiation', () => {
  const failingProvider: PaymentProvider = {
    id: 'test-gw',
    mode: 'sandbox',
    demo: true,
    async initiate() {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'gateway unavailable' };
    },
    async verify() {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'unused' };
    },
  };

  const workingProvider: PaymentProvider = {
    id: 'test-gw',
    mode: 'sandbox',
    demo: true,
    async initiate({ order }) {
      return {
        ok: true,
        value: {
          providerId: 'test-gw',
          mode: 'sandbox',
          demo: true,
          paymentUrl: `/pay/${order.orderNumber}`,
          reference: `ref-${order.orderNumber}`,
        },
      };
    },
    async verify() {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'unused' };
    },
  };

  it('cancels the unpaid order when initiation fails instead of leaving an orphan', async () => {
    const { order, accessToken } = await makeOrder();

    await expect(
      initiateOrderPayment({
        orderNumber: order.orderNumber,
        accessToken,
        provider: failingProvider,
        db: ctx.db,
      }),
    ).rejects.toMatchObject({ code: 'PAYMENT_FAILED' });

    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.status).toBe('cancelled');

    const events = await listPaymentEvents(order.orderNumber, { db: ctx.db });
    expect(events.map((event) => event.type)).toContain('failed');

    const audit = await listAuditLog({ db: ctx.db });
    expect(audit.map((entry) => entry.action)).toContain('payment.initiation_failed');
  });

  it('stores the provider reference before redirecting the customer', async () => {
    const { order, accessToken } = await makeOrder();
    const result = await initiateOrderPayment({
      orderNumber: order.orderNumber,
      accessToken,
      provider: workingProvider,
      db: ctx.db,
    });
    expect(result.paymentUrl).toBe(`/pay/${order.orderNumber}`);

    const [attemptRow] = await ctx.db
      .select()
      .from(paymentAttempts)
      .where(eq(paymentAttempts.orderId, order.id));
    expect(attemptRow?.status).toBe('initiated');
    expect(attemptRow?.providerReference).toBe(`ref-${order.orderNumber}`);
    expect(attemptRow?.amountToman).toBe(480_000);
    expect(attemptRow?.currency).toBe('IRT');
  });
});

describe.skipIf(!isDatabaseAvailable())('payment callback route', () => {
  function callbackRequest(
    provider: string,
    body: string,
    contentType = 'application/json',
  ) {
    return callbackRoute(
      new Request(`${ORIGIN}/api/payment/callback/${provider}`, {
        method: 'POST',
        headers: { 'content-type': contentType },
        body,
      }),
      { params: Promise.resolve({ provider }) },
    );
  }

  function registerTestVerifier(overrides: { amountToman?: number; demo?: boolean } = {}) {
    registerPaymentCallbackVerifier({
      providerId: 'test-gw',
      async verify({ fields }) {
        const settled = verification({
          reference: fields.reference ?? 'missing',
          amountToman: overrides.amountToman ?? 480_000,
          demo: overrides.demo ?? true,
        });
        return {
          ok: true,
          value: { ...settled, verifiedAt: settled.verifiedAt.toISOString() },
        };
      },
    });
  }

  async function initiatedOrder() {
    const { order, accessToken } = await makeOrder();
    const provider: PaymentProvider = {
      id: 'test-gw',
      mode: 'sandbox',
      demo: true,
      async initiate({ order: target }) {
        return {
          ok: true,
          value: {
            providerId: 'test-gw',
            mode: 'sandbox',
            demo: true,
            paymentUrl: '/pay',
            reference: `ref-${target.orderNumber}`,
          },
        };
      },
      async verify() {
        return { ok: false, code: 'PAYMENT_FAILED', message: 'unused' };
      },
    };
    await initiateOrderPayment({
      orderNumber: order.orderNumber,
      accessToken,
      provider,
      db: ctx.db,
    });
    return { order, accessToken };
  }

  it('fails closed with no provider registered', async () => {
    const response = await callbackRequest('zarinpal', '{"reference":"x"}');
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('PAYMENT_NOT_CONFIGURED');
  });

  it('settles a verified callback exactly once', async () => {
    const { order } = await initiatedOrder();
    registerTestVerifier();

    const first = await callbackRequest(
      'test-gw',
      JSON.stringify({ reference: `ref-${order.orderNumber}` }),
    );
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ ok: true, matched: true, duplicate: false });

    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.status).toBe('demo_paid');
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(1);

    const replay = await callbackRequest(
      'test-gw',
      JSON.stringify({ reference: `ref-${order.orderNumber}` }),
    );
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({ duplicate: true });
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(1);
  });

  it('rejects an amount mismatch callback without changing the order', async () => {
    const { order } = await initiatedOrder();
    registerTestVerifier({ amountToman: 1 });

    const response = await callbackRequest(
      'test-gw',
      JSON.stringify({ reference: `ref-${order.orderNumber}` }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()) as { error: { code: string } }).toMatchObject({
      error: { code: 'AMOUNT_MISMATCH' },
    });

    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.status).toBe('awaiting_payment');
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(0);
  });

  it('acknowledges an unknown reference without creating anything', async () => {
    registerTestVerifier();
    const response = await callbackRequest('test-gw', JSON.stringify({ reference: 'unknown' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, matched: false });
  });

  it('accepts form-encoded callbacks and rejects unsupported or oversized bodies', async () => {
    const { order } = await initiatedOrder();
    registerTestVerifier();

    const form = await callbackRequest(
      'test-gw',
      `reference=${encodeURIComponent(`ref-${order.orderNumber}`)}`,
      'application/x-www-form-urlencoded',
    );
    expect(form.status).toBe(200);

    const wrongType = await callbackRequest('test-gw', 'reference=x', 'text/plain');
    expect(wrongType.status).toBe(415);

    const oversized = await callbackRequest(
      'test-gw',
      JSON.stringify({ reference: 'x', padding: 'a'.repeat(20_000) }),
    );
    expect(oversized.status).toBe(413);
  });
});
