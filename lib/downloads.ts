import { createHmac, timingSafeEqual } from 'node:crypto';

export const DOWNLOAD_TOKEN_TTL_SECONDS = 15 * 60;

export interface DownloadPayload {
  v: 1;
  o: string;
  p: string;
  e: number;
}

const ORDER_NUMBER_PATTERN = /^DP-[A-Z0-9]{6,16}$/;
const PRODUCT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{2,63}$/;

function sign(payloadPart: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(payloadPart).digest();
}

export function createDownloadToken(input: {
  orderNumber: string;
  productId: string;
  secret: string;
  now?: number;
  ttlSeconds?: number;
}): string {
  if (!ORDER_NUMBER_PATTERN.test(input.orderNumber)) {
    throw new Error('Invalid order number');
  }
  if (!PRODUCT_ID_PATTERN.test(input.productId)) {
    throw new Error('Invalid product id');
  }
  const nowSeconds = Math.floor((input.now ?? Date.now()) / 1000);
  const payload: DownloadPayload = {
    v: 1,
    o: input.orderNumber,
    p: input.productId,
    e: nowSeconds + (input.ttlSeconds ?? DOWNLOAD_TOKEN_TTL_SECONDS),
  };
  const payloadPart = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${payloadPart}.${sign(payloadPart, input.secret).toString('base64url')}`;
}

export function verifyDownloadToken(
  token: string,
  secret: string,
  now: number = Date.now(),
): DownloadPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadPart, signaturePart] = parts;
  if (!payloadPart || !signaturePart) return null;

  let provided: Buffer;
  try {
    provided = Buffer.from(signaturePart, 'base64url');
  } catch {
    return null;
  }
  const expected = sign(payloadPart, secret);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;

  const payload = parsed as Record<string, unknown>;
  const nowSeconds = Math.floor(now / 1000);
  if (
    payload.v !== 1 ||
    typeof payload.o !== 'string' ||
    typeof payload.p !== 'string' ||
    typeof payload.e !== 'number' ||
    !ORDER_NUMBER_PATTERN.test(payload.o) ||
    !PRODUCT_ID_PATTERN.test(payload.p) ||
    payload.e <= nowSeconds
  ) {
    return null;
  }

  return { v: 1, o: payload.o, p: payload.p, e: payload.e };
}
