import { describe, expect, it } from 'vitest';
import { parseOrderAccess, serializeOrderAccess } from '@/lib/order-cookie';

describe('order access cookie', () => {
  it('round-trips order number and token', () => {
    const token = 'a'.repeat(43);
    const value = serializeOrderAccess('DP-ABC12345', token);
    expect(parseOrderAccess(value)).toEqual({
      orderNumber: 'DP-ABC12345',
      accessToken: token,
    });
  });

  it('rejects malformed cookie values', () => {
    expect(parseOrderAccess(undefined)).toBeNull();
    expect(parseOrderAccess('')).toBeNull();
    expect(parseOrderAccess('no-dot')).toBeNull();
    expect(parseOrderAccess('DP-ABC12345.short')).toBeNull();
    expect(parseOrderAccess(`bad.${'a'.repeat(43)}`)).toBeNull();
  });

  it('refuses to serialize invalid values', () => {
    expect(() => serializeOrderAccess('bad', 'a'.repeat(43))).toThrow();
    expect(() => serializeOrderAccess('DP-ABC12345', 'short')).toThrow();
  });
});
