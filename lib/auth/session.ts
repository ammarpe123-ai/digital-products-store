export const ADMIN_COOKIE_NAME = 'dps_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60;

export interface AdminSessionPayload {
  sub: 'admin';
  iat: number;
  exp: number;
  nonce: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function createAdminSession(
  secret: string,
  options: { now?: number; ttlSeconds?: number; nonce?: string } = {},
): Promise<string> {
  const now = Math.floor((options.now ?? Date.now()) / 1000);
  const payload: AdminSessionPayload = {
    sub: 'admin',
    iat: now,
    exp: now + (options.ttlSeconds ?? ADMIN_SESSION_TTL_SECONDS),
    nonce: options.nonce ?? toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
  };
  const payloadPart = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    'HMAC',
    await importKey(secret),
    encoder.encode(payloadPart),
  );
  return `${payloadPart}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyAdminSession(
  token: string,
  secret: string,
  now: number = Date.now(),
): Promise<AdminSessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadPart, signaturePart] = parts;
  if (!payloadPart || !signaturePart) return null;

  const signature = fromBase64Url(signaturePart);
  if (!signature) return null;

  let valid: boolean;
  try {
    valid = await crypto.subtle.verify(
      'HMAC',
      await importKey(secret),
      signature,
      encoder.encode(payloadPart),
    );
  } catch {
    return null;
  }
  if (!valid) return null;

  const payloadBytes = fromBase64Url(payloadPart);
  if (!payloadBytes) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoder.decode(payloadBytes));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;

  const payload = parsed as Record<string, unknown>;
  const nowSeconds = Math.floor(now / 1000);
  if (
    payload.sub !== 'admin' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number' ||
    typeof payload.nonce !== 'string' ||
    payload.nonce.length < 8 ||
    payload.exp <= nowSeconds ||
    payload.iat > nowSeconds + 300
  ) {
    return null;
  }

  return {
    sub: 'admin',
    iat: payload.iat,
    exp: payload.exp,
    nonce: payload.nonce,
  };
}
