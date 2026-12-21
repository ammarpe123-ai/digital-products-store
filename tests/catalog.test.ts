import { describe, expect, it } from 'vitest';
import { categories, demoProducts, filterProducts, normalizeQuery } from '@/lib/catalog';
import type { PublicProduct } from '@/lib/types';

const activeProducts: PublicProduct[] = demoProducts.map((product) => ({
  ...product,
  active: true,
}));

describe('demo catalogue', () => {
  it('contains only clearly labelled demo products with valid data', () => {
    expect(demoProducts.length).toBeGreaterThan(0);
    for (const product of demoProducts) {
      expect(product.demo).toBe(true);
      expect(product.name).toContain('نمونه');
      expect(Number.isInteger(product.priceToman)).toBe(true);
      expect(product.priceToman).toBeGreaterThan(0);
      expect(product.description.length).toBeGreaterThan(0);
      expect(product.license).toContain('نمایشی');
      expect(categories.some((category) => category.id === product.categoryId)).toBe(true);
    }
  });

  it('has unique ids and slugs', () => {
    const ids = new Set(demoProducts.map((product) => product.id));
    const slugs = new Set(demoProducts.map((product) => product.slug));
    expect(ids.size).toBe(demoProducts.length);
    expect(slugs.size).toBe(demoProducts.length);
  });
});

describe('catalogue filtering', () => {
  it('filters by category', () => {
    const result = filterProducts(activeProducts, { category: 'templates' });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((product) => product.categoryId === 'templates')).toBe(true);
  });

  it('searches names and descriptions', () => {
    const result = filterProducts(activeProducts, { query: 'پریست' });
    expect(result.some((product) => product.id === 'demo-photo-preset')).toBe(true);
  });

  it('normalizes Arabic yeh and kaf variants', () => {
    expect(normalizeQuery('كتاب')).toBe('کتاب');
    expect(normalizeQuery('  علي  ')).toBe('علی');
    expect(filterProducts(activeProducts, { query: 'كتاب' }).length).toBeGreaterThan(0);
  });

  it('never returns inactive products', () => {
    const products = activeProducts.map((product) =>
      product.id === 'demo-photo-preset' ? { ...product, active: false } : product,
    );
    const result = filterProducts(products, {});
    expect(result.some((product) => product.id === 'demo-photo-preset')).toBe(false);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterProducts(activeProducts, { query: 'zzzz-no-match' })).toEqual([]);
  });
});
