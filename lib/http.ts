import { MAX_JSON_BODY_BYTES } from '@/lib/constants';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Best-effort CSRF guard for state-changing requests. Browsers send Origin on
 * cross-site POSTs; requests without an Origin header are allowed so that
 * non-browser clients can still use the API.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const targetUrl = new URL(request.url);
    return originUrl.host === targetUrl.host && originUrl.protocol === targetUrl.protocol;
  } catch {
    return false;
  }
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type باید application/json باشد.');
  }

  const declaredLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BODY_BYTES) {
    throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'حجم درخواست بیش از حد مجاز است.');
  }

  const text = await request.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_JSON_BODY_BYTES) {
    throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'حجم درخواست بیش از حد مجاز است.');
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'بدنهٔ درخواست JSON معتبر نیست.');
  }
}
