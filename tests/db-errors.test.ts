import { describe, expect, it } from 'vitest';
import { isCheckViolation, isForeignKeyViolation, isUniqueViolation } from '@/lib/db/errors';

class DrizzleQueryError extends Error {
  constructor(
    message: string,
    readonly cause: unknown,
  ) {
    super(message);
  }
}

describe('postgres error helpers', () => {
  it('detects a unique violation wrapped by drizzle', () => {
    const wrapped = new DrizzleQueryError('Failed query', {
      code: '23505',
      constraint: 'orders_order_number_key',
    });
    expect(isUniqueViolation(wrapped)).toBe(true);
    expect(isUniqueViolation(wrapped, 'orders_order_number_key')).toBe(true);
    expect(isUniqueViolation(wrapped, 'other_constraint')).toBe(false);
  });

  it('ignores unrelated errors and malformed causes', () => {
    expect(isUniqueViolation(new Error('boom'))).toBe(false);
    expect(isUniqueViolation({ cause: null })).toBe(false);
    expect(isUniqueViolation(undefined)).toBe(false);
  });

  it('detects check and foreign-key violations', () => {
    expect(isCheckViolation({ cause: { code: '23514', constraint: 'orders_status_valid' } })).toBe(
      true,
    );
    expect(isForeignKeyViolation({ cause: { code: '23503' } })).toBe(true);
    expect(isForeignKeyViolation({ cause: { code: '23505' } })).toBe(false);
  });
});
