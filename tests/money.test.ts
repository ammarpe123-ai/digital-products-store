import { describe, expect, it } from 'vitest';
import { formatNumberFa, formatToman } from '@/lib/money';

describe('money formatting', () => {
  it('formats Toman amounts with Persian digits and unit', () => {
    const formatted = formatToman(490_000);
    expect(formatted).toContain('تومان');
    expect(formatted).toMatch(/[۰-۹]/);
    expect(formatted).not.toMatch(/[0-9]/);
  });

  it('formats zero without a decimal part', () => {
    expect(formatToman(0)).toBe('۰ تومان');
  });

  it('rejects non-finite values', () => {
    expect(() => formatNumberFa(Number.NaN)).toThrow(TypeError);
    expect(() => formatNumberFa(Number.POSITIVE_INFINITY)).toThrow(TypeError);
  });
});
