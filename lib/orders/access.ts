import { createHash, timingSafeEqual } from 'node:crypto';

export function hashAccessToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function verifyOrderAccess(
  order: { accessTokenHash: string },
  token: string,
): boolean {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) return false;
  const provided = Buffer.from(hashAccessToken(token), 'hex');
  const expected = Buffer.from(order.accessTokenHash, 'hex');
  if (provided.length !== expected.length || expected.length === 0) return false;
  return timingSafeEqual(provided, expected);
}
