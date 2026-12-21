import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyAdminOrderAction,
  canDownloadOrder,
  createOrder,
  getCatalogProducts,
  getOrderByNumber,
  getOrderForAccess,
  listAuditLog,
  listEntitlements,
  listOrders,
  markDemoPaid,
  OrderError,
  summarizeOrders,
  updateProductByAdmin,
} from '@/lib/orders';
import {
  createTestDatabase,
  isDatabaseAvailable,
  type TestDatabaseContext,
} from './helpers/db';

const customer = { fullName: 'کاربر نمونه', email: 'Demo@Example.com' };

let ctx: TestDatabaseContext;

beforeAll(async () => {
  if (isDatabaseAvailable()) ctx = await createTestDatabase();
}, 60_000);

afterAll(async () => {
  if (ctx) await ctx.cleanup();
});

beforeEach(async () => {
  vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('PAYMENT_PROVIDER', 'mock');
  if (ctx) await ctx.reset();
});

describe.skipIf(!isDatabaseAvailable())('createOrder', () => {
  it('creates an awaiting-payment order using server-side prices', async () => {
    const { order, accessToken } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 2 }], customer },
      { db: ctx.db, now: new Date('2026-01-01T10:00:00Z') },
    );
    expect(order.orderNumber).toMatch(/^DP-[A-Z0-9]{8}$/);
    expect(order.status).toBe('awaiting_payment');
    expect(order.items[0]?.unitPriceToman).toBe(240_000);
    expect(order.totalToman).toBe(480_000);
    expect(order.demo).toBe(true);
    expect(order.payment.status).toBe('none');
    expect(order.customer.email).toBe('demo@example.com');
    expect(order.accessTokenHash).not.toBe(accessToken);
    expect(order.accessTokenHash).toHaveLength(64);
  });

  it('rejects unknown and inactive products', async () => {
    await expect(
      createOrder(
        { items: [{ productId: 'does-not-exist', quantity: 1 }], customer },
        { db: ctx.db },
      ),
    ).rejects.toMatchObject({ code: 'PRODUCT_UNAVAILABLE' });

    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 240_000,
      active: false,
      db: ctx.db,
    });
    await expect(
      createOrder(
        { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
        { db: ctx.db },
      ),
    ).rejects.toMatchObject({ code: 'PRODUCT_UNAVAILABLE' });
  });

  it('uses the admin price override for new orders', async () => {
    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 123_000,
      active: true,
      db: ctx.db,
    });
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 2 }], customer },
      { db: ctx.db },
    );
    expect(order.totalToman).toBe(246_000);
  });

  it('rejects duplicate lines, invalid quantities and invalid customers', async () => {
    await expect(
      createOrder(
        {
          items: [
            { productId: 'demo-photo-preset', quantity: 1 },
            { productId: 'demo-photo-preset', quantity: 1 },
          ],
          customer,
        },
        { db: ctx.db },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_ITEMS' });

    for (const quantity of [0, 11, 1.5]) {
      await expect(
        createOrder(
          { items: [{ productId: 'demo-photo-preset', quantity }], customer },
          { db: ctx.db },
        ),
      ).rejects.toBeInstanceOf(OrderError);
    }

    await expect(
      createOrder(
        {
          items: [{ productId: 'demo-photo-preset', quantity: 1 }],
          customer: { fullName: 'ا', email: 'bad' },
        },
        { db: ctx.db },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_CUSTOMER' });
  });

  it('generates unique order numbers', async () => {
    const first = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    const second = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    expect(first.order.orderNumber).not.toBe(second.order.orderNumber);
    expect(await listOrders({ db: ctx.db })).toHaveLength(2);
  });

  it('preserves cart order in the stored line items', async () => {
    const { order } = await createOrder(
      {
        items: [
          { productId: 'demo-line-icon-pack', quantity: 1 },
          { productId: 'demo-photo-preset', quantity: 1 },
        ],
        customer,
      },
      { db: ctx.db },
    );
    expect(order.items.map((item) => item.productId)).toEqual([
      'demo-line-icon-pack',
      'demo-photo-preset',
    ]);
  });
});

describe.skipIf(!isDatabaseAvailable())('order access', () => {
  it('accepts only the original access token', async () => {
    const { order, accessToken } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    expect(await getOrderForAccess(order.orderNumber, accessToken, { db: ctx.db })).not.toBeNull();
    expect(
      await getOrderForAccess(order.orderNumber, 'x'.repeat(43), { db: ctx.db }),
    ).toBeNull();
    expect(await getOrderForAccess('DP-NOTFOUND1', accessToken, { db: ctx.db })).toBeNull();
  });
});

describe.skipIf(!isDatabaseAvailable())('demo payment and fulfilment', () => {
  it('marks an order demo-paid only with the right token and state', async () => {
    const { order, accessToken } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 2 }], customer },
      { db: ctx.db },
    );

    await expect(
      markDemoPaid(order.orderNumber, 'x'.repeat(43), { db: ctx.db }),
    ).rejects.toMatchObject({ code: 'ORDER_ACCESS_DENIED' });

    const paid = await markDemoPaid(order.orderNumber, accessToken, { db: ctx.db });
    expect(paid.duplicate).toBe(false);
    expect(paid.order.status).toBe('demo_paid');
    expect(paid.order.payment.demo).toBe(true);
    expect(paid.order.payment.providerId).toBe('mock-sandbox');
    expect(canDownloadOrder(paid.order)).toBe(true);

    const entitlements = await listEntitlements(order.orderNumber, { db: ctx.db });
    expect(entitlements).toHaveLength(1);
    expect(entitlements[0]?.status).toBe('active');
  });

  it('treats a repeated demo confirmation as an idempotent no-op', async () => {
    const { order, accessToken } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    const first = await markDemoPaid(order.orderNumber, accessToken, { db: ctx.db });
    const second = await markDemoPaid(order.orderNumber, accessToken, { db: ctx.db });

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.order.status).toBe('demo_paid');
    expect(await listEntitlements(order.orderNumber, { db: ctx.db })).toHaveLength(1);
  });

  it('refuses demo payment when demo mode is disabled', async () => {
    const { order, accessToken } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'false');
    await expect(
      markDemoPaid(order.orderNumber, accessToken, { db: ctx.db }),
    ).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIGURED' });
  });

  it('enforces admin status transitions and writes an audit log', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    await expect(
      applyAdminOrderAction(order.orderNumber, 'fulfill', { db: ctx.db }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });

    const cancelled = await applyAdminOrderAction(order.orderNumber, 'cancel', { db: ctx.db });
    expect(cancelled.status).toBe('cancelled');

    const second = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    await markDemoPaid(second.order.orderNumber, second.accessToken, { db: ctx.db });
    const fulfilled = await applyAdminOrderAction(second.order.orderNumber, 'fulfill', {
      db: ctx.db,
    });
    expect(fulfilled.status).toBe('fulfilled');

    const audit = await listAuditLog({ db: ctx.db });
    expect(audit.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['order.cancel', 'order.fulfill']),
    );
  });

  it('does not allow download for unpaid orders', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    expect(canDownloadOrder(order)).toBe(false);
  });

  it('summarizes orders without counting demo totals as real revenue', async () => {
    const { order, accessToken } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 2 }], customer },
      { db: ctx.db },
    );
    await markDemoPaid(order.orderNumber, accessToken, { db: ctx.db });
    const summary = summarizeOrders(await listOrders({ db: ctx.db }));
    expect(summary.totalOrders).toBe(1);
    expect(summary.demoPaid).toBe(1);
    expect(summary.totalDemoToman).toBe(480_000);
  });
});

describe.skipIf(!isDatabaseAvailable())('admin product updates', () => {
  it('persists price and visibility changes', async () => {
    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 999_000,
      active: false,
      db: ctx.db,
    });
    const products = await getCatalogProducts({ db: ctx.db });
    const product = products.find((entry) => entry.id === 'demo-photo-preset');
    expect(product?.priceToman).toBe(999_000);
    expect(product?.active).toBe(false);
  });

  it('rejects unknown products', async () => {
    await expect(
      updateProductByAdmin({ productId: 'nope', priceToman: 1, active: true, db: ctx.db }),
    ).rejects.toThrow('PRODUCT_NOT_FOUND');
  });

  it('reads the created order back by number', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.orderNumber).toBe(order.orderNumber);
    expect(stored?.id).toBe(order.id);
  });
});
