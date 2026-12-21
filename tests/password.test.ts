import { describe, expect, it } from 'vitest';
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from '@/lib/auth/password';

describe('admin password hashing', () => {
  it('hashes and verifies a password', () => {
    const hash = hashPassword('correct horse battery staple');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(hash).not.toContain('correct horse');
    expect(verifyPassword('correct horse battery staple', hash)).toBe(true);
  });

  it('rejects a wrong password', () => {
    const hash = hashPassword('correct horse battery staple');
    expect(verifyPassword('wrong password entirely', hash)).toBe(false);
  });

  it('rejects short passwords', () => {
    expect(() => hashPassword('short')).toThrow();
    expect(MIN_PASSWORD_LENGTH).toBeGreaterThanOrEqual(12);
  });

  it('fails closed on malformed or hostile hashes', () => {
    expect(verifyPassword('anything', '')).toBe(false);
    expect(verifyPassword('anything', 'plain$text')).toBe(false);
    expect(verifyPassword('anything', 'scrypt$1$1$1$aaa$bbb')).toBe(false);
    expect(verifyPassword('anything', 'scrypt$999999999$8$1$YWJjZGVmZ2g$YWJjZGVmZ2hpams')).toBe(
      false,
    );
  });
});
