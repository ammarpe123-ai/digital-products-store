import { describe, expect, it } from 'vitest';
import { createDownloadToken, verifyDownloadToken } from '@/lib/downloads';

const secret = 's'.repeat(48);
const now = Date.UTC(2026, 0, 1, 12, 0, 0);

describe('download tokens', () => {
  it('round-trips a valid token', () => {
    const token = createDownloadToken({
      orderNumber: 'DP-ABC12345',
      productId: 'demo-photo-preset',
      secret,
      now,
      ttlSeconds: 60,
    });
    expect(verifyDownloadToken(token, secret, now + 30_000)).toMatchObject({
      v: 1,
      o: 'DP-ABC12345',
      p: 'demo-photo-preset',
    });
  });

  it('rejects expired tokens', () => {
    const token = createDownloadToken({
      orderNumber: 'DP-ABC12345',
      productId: 'demo-photo-preset',
      secret,
      now,
      ttlSeconds: 60,
    });
    expect(verifyDownloadToken(token, secret, now + 61_000)).toBeNull();
  });

  it('rejects a token signed with another secret', () => {
    const token = createDownloadToken({
      orderNumber: 'DP-ABC12345',
      productId: 'demo-photo-preset',
      secret,
      now,
    });
    expect(verifyDownloadToken(token, 'x'.repeat(48), now)).toBeNull();
  });

  it('rejects tampered payloads', () => {
    const token = createDownloadToken({
      orderNumber: 'DP-ABC12345',
      productId: 'demo-photo-preset',
      secret,
      now,
    });
    const [payload, signature] = token.split('.');
    const decoded = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString('utf8'));
    decoded.p = 'demo-line-icon-pack';
    const forged = Buffer.from(JSON.stringify(decoded)).toString('base64url');
    expect(verifyDownloadToken(`${forged}.${signature}`, secret, now)).toBeNull();
  });

  it('rejects malformed tokens', () => {
    expect(verifyDownloadToken('', secret, now)).toBeNull();
    expect(verifyDownloadToken('a.b.c', secret, now)).toBeNull();
    expect(verifyDownloadToken('not-a-token', secret, now)).toBeNull();
  });

  it('refuses to sign invalid identifiers', () => {
    expect(() =>
      createDownloadToken({ orderNumber: 'bad', productId: 'demo-a', secret, now }),
    ).toThrow();
    expect(() =>
      createDownloadToken({ orderNumber: 'DP-ABC12345', productId: '../secret', secret, now }),
    ).toThrow();
  });
});
