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
 * Best-effort CSRF guard for state-changing browser requests. Browsers send
 * Origin on cross-site POSTs; requests without an Origin header are allowed so
 * that server-to-server callers (payment gateways) can still use the API.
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

/**
 * Reads the request body while enforcing the size cap. The stream is consumed
 * chunk by chunk, so an oversized or chunked body is rejected before it is
 * fully buffered in memory.
 */
async function readBodyWithLimit(request: Request, maxBytes: number): Promise<string> {
  const declaredLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'حجم درخواست بیش از حد مجاز است.');
  }

  if (!request.body) return '';

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'حجم درخواست بیش از حد مجاز است.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(combined);
}

function contentTypeOf(request: Request): string {
  return (request.headers.get('content-type') ?? '').toLowerCase();
}

export async function readJsonBody(
  request: Request,
  options: { maxBytes?: number } = {},
): Promise<unknown> {
  if (!contentTypeOf(request).includes('application/json')) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type باید application/json باشد.');
  }

  const text = await readBodyWithLimit(request, options.maxBytes ?? MAX_JSON_BODY_BYTES);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'بدنهٔ درخواست JSON معتبر نیست.');
  }
}

export interface CallbackBody {
  rawBody: string;
  fields: Record<string, string>;
}

/**
 * Payment gateways post either JSON or `application/x-www-form-urlencoded`.
 * Both shapes are returned raw as well, because a provider adapter must verify
 * the exact bytes it received rather than a re-serialized object.
 */
export async function readCallbackBody(
  request: Request,
  options: { maxBytes?: number } = {},
): Promise<CallbackBody> {
  const contentType = contentTypeOf(request);
  const isJson = contentType.includes('application/json');
  const isForm = contentType.includes('application/x-www-form-urlencoded');
  if (!isJson && !isForm) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'نوع محتوای بازگشت پرداخت پشتیبانی نمی‌شود.');
  }

  const rawBody = await readBodyWithLimit(request, options.maxBytes ?? MAX_JSON_BODY_BYTES);

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new HttpError(400, 'INVALID_JSON', 'بدنهٔ درخواست JSON معتبر نیست.');
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new HttpError(400, 'INVALID_JSON', 'بدنهٔ درخواست JSON معتبر نیست.');
    }
    const fields: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        fields[key] = String(value);
      }
    }
    return { rawBody, fields };
  }

  const fields: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(rawBody)) {
    fields[key] = value;
  }
  return { rawBody, fields };
}
