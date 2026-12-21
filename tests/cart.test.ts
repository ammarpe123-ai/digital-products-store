import { describe, expect, it } from 'vitest';
import { addLine, priceCart, removeLine, sanitizeLines, setQuantity } from '@/lib/cart';
import type { CartLine } from '@/lib/types';

const products = [
  { id: 'demo-a', name: 'A', slug: 'demo-a', priceToman: 100_000, active: true },
  { id: 'demo-b', name: 'B', slug: 'demo-b', priceToman: 250_000, active: true },
  { id: 'demo-c', name: 'C', slug: 'demo-c', priceToman: 50_000, active: false },
];

describe('cart operations', () => {
  it('adds a new line with the requested quantity', () => {
    expect(addLine([], 'demo-a', 2)).toEqual([{ productId: 'demo-a', quantity: 2 }]);
  });

  it('increments an existing line and clamps to the maximum quantity', () => {
    const once = addLine([], 'demo-a', 8);
    expect(addLine(once, 'demo-a', 5)).toEqual([{ productId: 'demo-a', quantity: 10 }]);
  });

  it('rejects invalid product identifiers', () => {
    expect(addLine([], '../etc/passwd')).toEqual([]);
    expect(addLine([], '')).toEqual([]);
  });

  it('does not grow beyond the maximum number of distinct items', () => {
    let lines: CartLine[] = [];
    for (let index = 0; index < 25; index += 1) {
      lines = addLine(lines, `demo-item-${index}`);
    }
    expect(lines).toHaveLength(20);
  });

  it('removes a line when quantity drops to zero', () => {
    const lines = addLine([], 'demo-a', 1);
    expect(setQuantity(lines, 'demo-a', 0)).toEqual([]);
    expect(removeLine(lines, 'demo-a')).toEqual([]);
  });

  it('clamps quantities when setting them', () => {
    const lines = addLine([], 'demo-a', 1);
    expect(setQuantity(lines, 'demo-a', 99)).toEqual([{ productId: 'demo-a', quantity: 10 }]);
  });

  it('sanitizes untrusted stored data', () => {
    const result = sanitizeLines([
      { productId: 'demo-a', quantity: 2 },
      { productId: 'demo-a', quantity: 4 },
      { productId: 'BAD ID', quantity: 1 },
      { productId: 'demo-b', quantity: -3 },
      { productId: 'demo-c', quantity: 'x' },
      null,
      'nope',
    ]);
    expect(result).toEqual([
      { productId: 'demo-a', quantity: 2 },
      { productId: 'demo-b', quantity: 1 },
    ]);
    expect(sanitizeLines('not-an-array')).toEqual([]);
  });
});

describe('priceCart', () => {
  it('prices lines from the catalogue and excludes unavailable products', () => {
    const priced = priceCart(
      [
        { productId: 'demo-a', quantity: 2 },
        { productId: 'demo-c', quantity: 1 },
        { productId: 'missing', quantity: 1 },
      ],
      products,
    );

    expect(priced.lines).toHaveLength(1);
    expect(priced.subtotalToman).toBe(200_000);
    expect(priced.count).toBe(2);
    expect(priced.unavailableProductIds).toEqual(['demo-c', 'missing']);
  });

  it('uses catalogue prices, never client-supplied prices', () => {
    const priced = priceCart([{ productId: 'demo-b', quantity: 3 }], products);
    expect(priced.subtotalToman).toBe(750_000);
  });
});
