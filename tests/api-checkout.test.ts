import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as downloadRoute } from '@/app/api/downloads/[token]/route';
import { GET as orderRoute } from '@/app/api/orders/[orderNumber]/route';
import { POST as checkoutRoute } from '@/app/api/checkout/route';
import { POST as demoCompleteRoute } from '@/app/api/payment/mock/complete/route';
import { createDownloadToken } from '@/lib/downloads';
import { listOrders, listEntitlements, listPaymentEvents } from '@/lib/orders';
import { resetRateLimits } from '@/lib/rate-limit';
import {
  createTestDatabase,
  isDatabaseAvailable,
  type TestDatabaseContext,
} from './helpers/db';

const SECRET = 'q'.repeat(48);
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
  vi.stubEnv('DOWNLOAD_SIGNING_SECRET', SECRET);
  resetRateLimits();
});

const checkoutBody = {
  items: [{ productId: 'demo-photo-preset', quantity: 2 }],
  customer: {
    fullName: 'کاربر نمونه',
    email: 'buyer@example.com',
    phone: '09123456789',
  },
  acknowledgeDemo: true,
};

function checkoutRequest(body: unknown, origin = ORIGIN) {
  return new Request(`${ORIGIN}/api/checkout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify(body),
  });
}

async function createDemoOrder() {
  const response = await checkoutRoute(checkoutRequest(checkoutBody));
  expect(response.status).toBe(201);
  return (await response.json()) as {
    orderNumber: string;
    accessToken: string;
    paymentUrl: string;
    demo: boolean;
  };
}

function downloadRequest(token: string) {
  return downloadRoute(new Request(`${ORIGIN}/api/downloads/${token}`), {
    params: Promise.resolve({ token }),
  });
}

function demoCompleteRequest(orderNumber: string, accessToken: string) {
  return demoCompleteRoute(
    new Request(`${ORIGIN}/api/payment/mock/complete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN },
      body: JSON.stringify({ orderNumber, accessToken }),
    }),
  );
}

describe.skipIf(!isDatabaseAvailable())('checkout API boundary', () => {
  it('returns 503 and creates no order when payment is not configured', async () => {
    vi.stubEnv('PAYMENT_PROVIDER', 'none');
    const response = await checkoutRoute(checkoutRequest(checkoutBody));
    expect(response.status).toBe(503);
    const data = (await response.json()) as { error: { code: string } };
    expect(data.error.code).toBe('PAYMENT_NOT_CONFIGURED');
    expect(await listOrders()).toHaveLength(0);
  });

  it('returns 503 and creates no order when the database is not configured', async () => {
    vi.stubEnv('DATABASE_URL', '');
    const response = await checkoutRoute(checkoutRequest(checkoutBody));
    expect(response.status).toBe(503);
    const data = (await response.json()) as { error: { code: string } };
    expect(data.error.code).toBe('DATABASE_NOT_CONFIGURED');
  });

  it('requires explicit demo acknowledgement', async () => {
    const response = await checkoutRoute(
      checkoutRequest({ items: checkoutBody.items, customer: checkoutBody.customer }),
    );
    expect(response.status).toBe(400);
    const data = (await response.json()) as { error: { code: string } };
    expect(data.error.code).toBe('DEMO_ACKNOWLEDGEMENT_REQUIRED');
  });

  it('rejects invalid payloads and cross-origin requests', async () => {
    const invalid = await checkoutRoute(
      checkoutRequest({ ...checkoutBody, customer: { fullName: 'ا', email: 'bad' } }),
    );
    expect(invalid.status).toBe(400);

    const crossOrigin = await checkoutRoute(
      checkoutRequest(checkoutBody, 'https://evil.example'),
    );
    expect(crossOrigin.status).toBe(403);
  });

  it('creates a demo order with server-calculated totals and a bound payment attempt', async () => {
    const data = await createDemoOrder();
    expect(data.orderNumber).toMatch(/^DP-[A-Z0-9]{8}$/);
    expect(data.demo).toBe(true);
    expect(data.paymentUrl).toBe(`/demo/payment?order=${data.orderNumber}`);
    expect(data.accessToken.length).toBeGreaterThanOrEqual(40);

    const orders = await listOrders();
    expect(orders).toHaveLength(1);
    expect(orders[0]?.totalToman).toBe(480_000);
    expect(orders[0]?.status).toBe('awaiting_payment');

    const events = await listPaymentEvents(data.orderNumber);
    expect(events.map((event) => event.type)).toContain('initiated');
  });
});

describe.skipIf(!isDatabaseAvailable())('order and download API boundary', () => {
  it('returns a sanitized order only with the access token', async () => {
    const data = await createDemoOrder();

    const authorized = await orderRoute(
      new Request(`${ORIGIN}/api/orders/${data.orderNumber}`, {
        headers: { 'x-order-token': data.accessToken },
      }),
      { params: Promise.resolve({ orderNumber: data.orderNumber }) },
    );
    expect(authorized.status).toBe(200);
    const body = (await authorized.json()) as Record<string, unknown>;
    expect(body.orderNumber).toBe(data.orderNumber);
    expect(body.customer).toBeUndefined();
    expect(body.accessTokenHash).toBeUndefined();
    expect(body.id).toBeUndefined();

    const denied = await orderRoute(
      new Request(`${ORIGIN}/api/orders/${data.orderNumber}`, {
        headers: { 'x-order-token': 'x'.repeat(43) },
      }),
      { params: Promise.resolve({ orderNumber: data.orderNumber }) },
    );
    expect(denied.status).toBe(404);
  });

  it('denies downloads before payment and allows them after demo verification', async () => {
    const data = await createDemoOrder();
    const beforeToken = createDownloadToken({
      orderNumber: data.orderNumber,
      productId: 'demo-photo-preset',
      secret: SECRET,
    });

    const before = await downloadRequest(beforeToken);
    expect(before.status).toBe(403);

    const completed = await demoCompleteRequest(data.orderNumber, data.accessToken);
    expect(completed.status).toBe(200);
    const completion = (await completed.json()) as {
      redirectUrl: string;
      demo: boolean;
      duplicate: boolean;
    };
    expect(completion.demo).toBe(true);
    expect(completion.duplicate).toBe(false);
    expect(completion.redirectUrl).toBe(`/orders/${data.orderNumber}`);
    expect(completed.headers.get('set-cookie')).toContain('dps_order_access=');
    expect(completed.headers.get('set-cookie')).toContain('HttpOnly');

    const afterToken = createDownloadToken({
      orderNumber: data.orderNumber,
      productId: 'demo-photo-preset',
      secret: SECRET,
    });
    const after = await downloadRequest(afterToken);
    expect(after.status).toBe(200);
    expect(after.headers.get('x-demo-content')).toBe('true');
    expect(after.headers.get('content-disposition')).toContain('-demo.txt');
    const text = await after.text();
    expect(text).toContain('فایل نمایشی');
    expect(text).toContain('محصول واقعی نیست');

    const repeated = await demoCompleteRequest(data.orderNumber, data.accessToken);
    expect(repeated.status).toBe(200);
    const repeatedBody = (await repeated.json()) as { duplicate: boolean };
    expect(repeatedBody.duplicate).toBe(true);
    expect(await listEntitlements(data.orderNumber)).toHaveLength(1);
  });

  it('rejects tokens for products outside the order and expired tokens', async () => {
    const data = await createDemoOrder();
    await demoCompleteRequest(data.orderNumber, data.accessToken);

    const foreignProductToken = createDownloadToken({
      orderNumber: data.orderNumber,
      productId: 'demo-line-icon-pack',
      secret: SECRET,
    });
    const foreign = await downloadRequest(foreignProductToken);
    expect(foreign.status).toBe(403);

    const expiredToken = createDownloadToken({
      orderNumber: data.orderNumber,
      productId: 'demo-photo-preset',
      secret: SECRET,
      now: Date.now() - 120_000,
      ttlSeconds: 60,
    });
    const expired = await downloadRequest(expiredToken);
    expect(expired.status).toBe(404);
  });

  it('rejects demo completion when demo mode is disabled', async () => {
    const data = await createDemoOrder();
    vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'false');
    const response = await demoCompleteRequest(data.orderNumber, data.accessToken);
    expect(response.status).toBe(503);
  });
});
