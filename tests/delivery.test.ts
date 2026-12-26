import { describe, expect, it } from 'vitest';
import { demoProducts } from '@/lib/catalog';
import {
  buildDeliveryFile,
  RealDeliveryNotConfiguredError,
  resolveDeliveryFile,
  StorageNotConfiguredError,
} from '@/lib/delivery';
import { getPrivateStorage } from '@/lib/storage';
import type { PrivateStorageAdapter } from '@/lib/storage/types';
import type { AppConfig } from '@/lib/config';
import type { Order, PublicProduct } from '@/lib/types';

const product: PublicProduct = { ...demoProducts[0]!, active: true };

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    orderNumber: 'DP-ABC12345',
    items: [
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        unitPriceToman: product.priceToman,
        quantity: 1,
        lineTotalToman: product.priceToman,
      },
    ],
    subtotalToman: product.priceToman,
    totalToman: product.priceToman,
    customer: { fullName: 'کاربر نمونه', email: 'demo@example.com' },
    status: 'demo_paid',
    payment: { providerId: 'mock-sandbox', demo: true, status: 'demo_succeeded' },
    demo: true,
    accessTokenHash: 'a'.repeat(64),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    isProduction: false,
    demoPaymentsEnabled: false,
    paymentProvider: 'none',
    livePaymentsEnabled: false,
    zarinpal: { configured: false, merchantId: null, sandbox: false, siteUrl: null },
    admin: { enabled: false, passwordHash: null, sessionSecret: null },
    downloadSecret: null,
    database: { configured: false },
    storage: { provider: 'none', directory: null, configured: false },
    warnings: [],
    ...overrides,
  };
}

const inMemoryStorage: PrivateStorageAdapter = {
  id: 'test-memory',
  async read(key) {
    if (key !== 'private/key.zip') throw new Error('unexpected key');
    return new Uint8Array([1, 2, 3, 4]);
  },
};

describe('demo delivery boundary', () => {
  it('produces an unmistakably demo text file', () => {
    const file = buildDeliveryFile(makeOrder(), product);
    expect(file.demo).toBe(true);
    expect(file.fileName).toBe(`${product.slug}-demo.txt`);
    expect(file.contentType).toContain('text/plain');
    expect(file.content as string).toContain('فایل نمایشی');
    expect(file.content as string).toContain('محصول واقعی نیست');
    expect(file.content as string).toContain('DP-ABC12345');
    expect(file.content as string).toContain('پرداخت آزمایشی');
  });

  it('refuses to serve a demo file for a non-demo order', () => {
    expect(() => buildDeliveryFile(makeOrder({ demo: false }), product)).toThrow(
      RealDeliveryNotConfiguredError,
    );
  });
});

describe('private delivery boundary', () => {
  it('serves a real order only from the configured private storage', async () => {
    const file = await resolveDeliveryFile({
      order: makeOrder({ demo: false, status: 'paid' }),
      product: { ...product, demo: false },
      file: {
        productId: product.id,
        storageKey: 'private/key.zip',
        fileName: 'bundle.zip',
        contentType: 'application/zip',
      },
      storage: inMemoryStorage,
    });
    expect(file.demo).toBe(false);
    expect(file.fileName).toBe('bundle.zip');
    expect(file.content).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it('fails closed when storage is not configured', async () => {
    const storage = getPrivateStorage(makeConfig());
    await expect(
      resolveDeliveryFile({
        order: makeOrder({ demo: false, status: 'paid' }),
        product: { ...product, demo: false },
        file: {
          productId: product.id,
          storageKey: 'private/key.zip',
          fileName: 'bundle.zip',
          contentType: 'application/zip',
        },
        storage,
      }),
    ).rejects.toBeInstanceOf(StorageNotConfiguredError);
  });

  it('fails closed when a real order has no stored file', async () => {
    await expect(
      resolveDeliveryFile({
        order: makeOrder({ demo: false, status: 'paid' }),
        product: { ...product, demo: false },
        file: null,
        storage: inMemoryStorage,
      }),
    ).rejects.toBeInstanceOf(RealDeliveryNotConfiguredError);
  });
});
