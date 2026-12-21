import { describe, expect, it } from 'vitest';
import { createAdminSession, verifyAdminSession } from '@/lib/auth/session';

const secret = 'k'.repeat(48);

describe('admin sessions', () => {
  it('creates and verifies a signed session', async () => {
    const token = await createAdminSession(secret, { nonce: 'nonce-12345678' });
    const payload = await verifyAdminSession(token, secret);
    expect(payload?.sub).toBe('admin');
    expect(payload?.nonce).toBe('nonce-12345678');
    expect(payload?.exp).toBeGreaterThan(payload?.iat ?? 0);
  });

  it('rejects a token signed with a different secret', async () => {
    const token = await createAdminSession(secret);
    expect(await verifyAdminSession(token, 'z'.repeat(48))).toBeNull();
  });

  it('rejects expired sessions', async () => {
    const now = Date.UTC(2026, 0, 1);
    const token = await createAdminSession(secret, { now, ttlSeconds: 60 });
    expect(await verifyAdminSession(token, secret, now + 61_000)).toBeNull();
  });

  it('rejects tampered payloads', async () => {
    const token = await createAdminSession(secret, { now: Date.UTC(2026, 0, 1) });
    const [payload, signature] = token.split('.');
    const decoded = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString('utf8'));
    decoded.sub = 'admin';
    decoded.exp += 10_000;
    const forged = Buffer.from(JSON.stringify(decoded)).toString('base64url');
    expect(await verifyAdminSession(`${forged}.${signature}`, secret)).toBeNull();
  });

  it('rejects malformed tokens', async () => {
    expect(await verifyAdminSession('', secret)).toBeNull();
    expect(await verifyAdminSession('a.b.c', secret)).toBeNull();
    expect(await verifyAdminSession('not-a-token', secret)).toBeNull();
  });
});
