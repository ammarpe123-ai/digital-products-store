import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyAdminOrderAction,
  canDownloadOrder,
  createOrder,
  getCatalogProducts,
  getOrderByNumber,
  getOrderForAccess,
  listAuditLog,
  listOrders,
  markDemoPaid,
  OrderError,
  summarizeOrders,
  updateProductByAdmin,
} from '@/lib/orders';

let dataDir: string;
const customer = { fullName: 'کاربر نمونه', email: 'Demo@Example.com' };

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'dps-orders-'));
  vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('PAYMENT_PROVIDER', 'mock');
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dataDir, { recursive: true, force: true });
});

async function makeOrder(items = [{ productId: 'demo-photo-preset', quantity: 2 }]) {
  return createOrder({ items, customer }, { dataDir, now: new Date('2026-01-01T10:00:00Z') });
}

describe('createOrder', () => {
  it('creates an awaiting-payment order using server-side prices', async () => {
    const { order, accessToken } = await makeOrder();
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
      createOrder({ items: [{ productId: 'does-not-exist', quantity: 1 }], customer }, { dataDir }),
    ).rejects.toMatchObject({ code: 'PRODUCT_UNAVAILABLE' });

    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 240_000,
      active: false,
      dataDir,
    });
    await expect(makeOrder()).rejects.toMatchObject({ code: 'PRODUCT_UNAVAILABLE' });
  });

  it('uses the admin price override for new orders', async () => {
    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 123_000,
      active: true,
      dataDir,
    });
    const { order } = await makeOrder();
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
        { dataDir },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_ITEMS' });

    for (const quantity of [0, 11, 1.5]) {
      await expect(
        createOrder({ items: [{ productId: 'demo-photo-preset', quantity }], customer }, { dataDir }),
      ).rejects.toBeInstanceOf(OrderError);
    }

    await expect(
      createOrder(
        {
          items: [{ productId: 'demo-photo-preset', quantity: 1 }],
          customer: { fullName: 'ا', email: 'bad' },
        },
        { dataDir },
      ),
    ).rejects.toMatchObject({ code: 'INVALID_CUSTOMER' });
  });

  it('generates unique order numbers', async () => {
    const first = await makeOrder();
    const second = await makeOrder();
    expect(first.order.orderNumber).not.toBe(second.order.orderNumber);
    expect(await listOrders(dataDir)).toHaveLength(2);
  });
});

describe('order access', () => {
  it('accepts only the original access token', async () => {
    const { order, accessToken } = await makeOrder();
    expect(await getOrderForAccess(order.orderNumber, accessToken, dataDir)).not.toBeNull();
    expect(await getOrderForAccess(order.orderNumber, 'x'.repeat(43), dataDir)).toBeNull();
    expect(await getOrderForAccess('DP-NOTFOUND1', accessToken, dataDir)).toBeNull();
  });
});

describe('demo payment and fulfilment', () => {
  it('marks an order demo-paid only with the right token and state', async () => {
    const { order, accessToken } = await makeOrder();

    await expect(
      markDemoPaid(order.orderNumber, 'x'.repeat(43), { dataDir }),
    ).rejects.toMatchObject({ code: 'ORDER_ACCESS_DENIED' });

    const paid = await markDemoPaid(order.orderNumber, accessToken, { dataDir });
    expect(paid.status).toBe('demo_paid');
    expect(paid.payment.demo).toBe(true);
    expect(paid.payment.providerId).toBe('mock-sandbox');
    expect(canDownloadOrder(paid)).toBe(true);

    await expect(
      markDemoPaid(order.orderNumber, accessToken, { dataDir }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('refuses demo payment when demo mode is disabled', async () => {
    const { order, accessToken } = await makeOrder();
    vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'false');
    await expect(
      markDemoPaid(order.orderNumber, accessToken, { dataDir }),
    ).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIGURED' });
  });

  it('enforces admin status transitions and writes an audit log', async () => {
    const { order } = await makeOrder();
    await expect(
      applyAdminOrderAction(order.orderNumber, 'fulfill', { dataDir }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });

    const cancelled = await applyAdminOrderAction(order.orderNumber, 'cancel', { dataDir });
    expect(cancelled.status).toBe('cancelled');

    const second = await makeOrder();
    await markDemoPaid(second.order.orderNumber, second.accessToken, { dataDir });
    const fulfilled = await applyAdminOrderAction(second.order.orderNumber, 'fulfill', {
      dataDir,
    });
    expect(fulfilled.status).toBe('fulfilled');

    const audit = await listAuditLog(dataDir);
    expect(audit.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['order.cancel', 'order.fulfill']),
    );
  });

  it('does not allow download for unpaid orders', async () => {
    const { order } = await makeOrder();
    expect(canDownloadOrder(order)).toBe(false);
  });

  it('summarizes orders without counting demo totals as real revenue', async () => {
    const { order, accessToken } = await makeOrder();
    await markDemoPaid(order.orderNumber, accessToken, { dataDir });
    const summary = summarizeOrders(await listOrders(dataDir));
    expect(summary.totalOrders).toBe(1);
    expect(summary.demoPaid).toBe(1);
    expect(summary.totalDemoToman).toBe(480_000);
  });
});

describe('admin product overrides', () => {
  it('persists price and visibility overrides', async () => {
    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 999_000,
      active: false,
      dataDir,
    });
    const products = await getCatalogProducts(dataDir);
    const product = products.find((entry) => entry.id === 'demo-photo-preset');
    expect(product?.priceToman).toBe(999_000);
    expect(product?.active).toBe(false);
  });

  it('rejects unknown products', async () => {
    await expect(
      updateProductByAdmin({ productId: 'nope', priceToman: 1, active: true, dataDir }),
    ).rejects.toThrow('PRODUCT_NOT_FOUND');
  });

  it('reads the created order back by number', async () => {
    const { order } = await makeOrder();
    const stored = await getOrderByNumber(order.orderNumber, dataDir);
    expect(stored?.orderNumber).toBe(order.orderNumber);
  });
});
