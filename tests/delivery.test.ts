import { describe, expect, it } from 'vitest';
import { demoProducts } from '@/lib/catalog';
import { buildDeliveryFile } from '@/lib/delivery';
import type { Order, PublicProduct } from '@/lib/types';

const product: PublicProduct = { ...demoProducts[0]!, active: true };

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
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

describe('demo delivery boundary', () => {
  it('produces an unmistakably demo text file', () => {
    const file = buildDeliveryFile(makeOrder(), product);
    expect(file.demo).toBe(true);
    expect(file.fileName).toBe(`${product.slug}-demo.txt`);
    expect(file.contentType).toContain('text/plain');
    expect(file.content).toContain('فایل نمایشی');
    expect(file.content).toContain('محصول واقعی نیست');
    expect(file.content).toContain('DP-ABC12345');
    expect(file.content).toContain('پرداخت آزمایشی');
  });

  it('refuses to serve a file for a non-demo order', () => {
    expect(() => buildDeliveryFile(makeOrder({ demo: false as never }), product)).toThrow(
      'REAL_DELIVERY_NOT_IMPLEMENTED',
    );
  });
});
