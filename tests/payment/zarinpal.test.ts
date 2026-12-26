import { describe, expect, it } from 'vitest';
import { tomanToRial } from '@/lib/payment/zarinpal';

describe('tomanToRial', () => {
  it('converts integer toman to rial exactly', () => {
    expect(tomanToRial(125_000)).toBe(1_250_000);
  });

  it('rejects zero, negative, fractional and unsafe amounts', () => {
    expect(tomanToRial(0)).toBeNull();\n    expect(tomanToRial(999)).toBeNull();\n    expect(tomanToRial(1000)).toBe(10_000);
    expect(tomanToRial(-10)).toBeNull();
    expect(tomanToRial(10.5)).toBeNull();
    expect(tomanToRial(Number.MAX_SAFE_INTEGER)).toBeNull();
  });
});
