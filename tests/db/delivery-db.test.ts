import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as downloadRoute } from '@/app/api/downloads/[token]/route';
import { createDownloadToken } from '@/lib/downloads';
import { createOrder, getOrderByNumber, markDemoPaid } from '@/lib/orders';
import { resetRateLimits } from '@/lib/rate-limit';
import {
  createTestDatabase,
  isDatabaseAvailable,
  type TestDatabaseContext,
} from '../helpers/db';

const SECRET = 'q'.repeat(48);
const ORIGIN = 'http://localhost:3000';
const customer = { fullName: 'کاربر نمونه', email: 'buyer@example.com' };

let ctx: TestDatabaseContext;
let storageDir: string;

beforeAll(async () => {
  if (isDatabaseAvailable()) ctx = await createTestDatabase();
  storageDir = await mkdtemp(path.join(tmpdir(), 'dps-storage-'));
}, 60_000);

afterAll(async () => {
  if (ctx) await ctx.cleanup();
  await rm(storageDir, { recursive: true, force: true });
});

beforeEach(async () => {
  if (ctx) await ctx.reset();
  vi.stubEnv('DATABASE_URL', ctx?.url ?? '');
  vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('PAYMENT_PROVIDER', 'mock');
  vi.stubEnv('DOWNLOAD_SIGNING_SECRET', SECRET);
  vi.stubEnv('PRIVATE_STORAGE_PROVIDER', 'none');
  vi.stubEnv('PRIVATE_STORAGE_DIR', '');
  resetRateLimits();
});

function requestToken(orderNumber: string, productId = 'demo-photo-preset') {
  return createDownloadToken({ orderNumber, productId, secret: SECRET });
}

function downloadRequest(token: string) {
  return downloadRoute(new Request(`${ORIGIN}/api/downloads/${token}`), {
    params: Promise.resolve({ token }),
  });
}

async function paidDemoOrder() {
  const { order, accessToken } = await createOrder(
    { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
    { db: ctx.db },
  );
  await markDemoPaid(order.orderNumber, accessToken, { db: ctx.db });
  return order;
}

describe.skipIf(!isDatabaseAvailable())('download authorization', () => {
  it('serves the demo file only for an order with an active entitlement', async () => {
    const order = await paidDemoOrder();
    const response = await downloadRequest(requestToken(order.orderNumber));
    expect(response.status).toBe(200);
    expect(response.headers.get('x-demo-content')).toBe('true');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(await response.text()).toContain('فایل نمایشی');
  });

  it('denies download when the entitlement is missing, even if the order is paid', async () => {
    const order = await paidDemoOrder();
    await ctx.pool.query('delete from download_entitlements where order_id = $1', [order.id]);

    const response = await downloadRequest(requestToken(order.orderNumber));
    expect(response.status).toBe(403);
  });

  it('denies download after the entitlement is revoked', async () => {
    const order = await paidDemoOrder();
    await ctx.pool.query(
      `update download_entitlements set status = 'revoked', revoked_at = now() where order_id = $1`,
      [order.id],
    );

    const response = await downloadRequest(requestToken(order.orderNumber));
    expect(response.status).toBe(403);
  });

  it('rejects expired tokens and products outside the order', async () => {
    const order = await paidDemoOrder();

    const expired = createDownloadToken({
      orderNumber: order.orderNumber,
      productId: 'demo-photo-preset',
      secret: SECRET,
      now: Date.now() - 120_000,
      ttlSeconds: 60,
    });
    expect((await downloadRequest(expired)).status).toBe(404);

    const foreign = await downloadRequest(requestToken(order.orderNumber, 'demo-line-icon-pack'));
    expect(foreign.status).toBe(403);
  });

  it('rejects a tampered token', async () => {
    const order = await paidDemoOrder();
    const token = requestToken(order.orderNumber);
    const tampered = `${token.slice(0, -2)}xy`;
    expect((await downloadRequest(tampered)).status).toBe(404);
  });
});

describe.skipIf(!isDatabaseAvailable())('private file delivery', () => {
  async function realPaidOrder() {
    const order = await paidDemoOrder();
    await ctx.pool.query(
      `update orders
          set demo = false,
              status = 'paid',
              payment_status = 'verified',
              payment_provider_id = 'test-gw',
              payment_demo = false,
              payment_reference = 'ref-real',
              paid_at = now()
        where id = $1`,
      [order.id],
    );
    await ctx.pool.query(
      `update products
          set file_storage_key = 'bundle.zip',
              file_name = 'bundle.zip',
              file_content_type = 'application/zip'
        where id = 'demo-photo-preset'`,
    );
    return order;
  }

  it('streams the private file without exposing a storage path', async () => {
    const order = await realPaidOrder();
    const bytes = Buffer.from('private-bundle-bytes');
    await writeFile(path.join(storageDir, 'bundle.zip'), bytes);
    vi.stubEnv('PRIVATE_STORAGE_PROVIDER', 'local');
    vi.stubEnv('PRIVATE_STORAGE_DIR', storageDir);

    const response = await downloadRequest(requestToken(order.orderNumber));
    expect(response.status).toBe(200);
    expect(response.headers.get('x-demo-content')).toBeNull();
    expect(response.headers.get('content-type')).toBe('application/zip');
    expect(response.headers.get('content-disposition')).toContain('bundle.zip');
    expect(response.headers.get('cache-control')).toContain('private');
    expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);

    const serializedHeaders = JSON.stringify([...response.headers.entries()]);
    expect(serializedHeaders).not.toContain(storageDir);
  });

  it('fails closed when private storage is not configured', async () => {
    const order = await realPaidOrder();
    const response = await downloadRequest(requestToken(order.orderNumber));
    expect(response.status).toBe(503);
  });

  it('refuses a storage key that escapes the private directory', async () => {
    const order = await realPaidOrder();
    await ctx.pool.query(
      `update products set file_storage_key = '../escaped.zip' where id = 'demo-photo-preset'`,
    );
    vi.stubEnv('PRIVATE_STORAGE_PROVIDER', 'local');
    vi.stubEnv('PRIVATE_STORAGE_DIR', storageDir);

    const response = await downloadRequest(requestToken(order.orderNumber));
    expect(response.status).toBe(404);
  });

  it('keeps the order status and entitlement consistent after delivery checks', async () => {
    const order = await paidDemoOrder();
    await downloadRequest(requestToken(order.orderNumber));
    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.status).toBe('demo_paid');
  });
});
