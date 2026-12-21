import { describe, expect, it } from 'vitest';
import { getClientIp, HttpError, isSameOrigin, readJsonBody } from '@/lib/http';

function jsonRequest(body: string, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/test', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  });
}

describe('origin checks', () => {
  it('accepts same-origin and origin-less requests', () => {
    expect(isSameOrigin(new Request('http://localhost:3000/api/x'))).toBe(true);
    expect(
      isSameOrigin(
        new Request('http://localhost:3000/api/x', {
          headers: { origin: 'http://localhost:3000' },
        }),
      ),
    ).toBe(true);
  });

  it('rejects cross-origin requests', () => {
    expect(
      isSameOrigin(
        new Request('http://localhost:3000/api/x', {
          headers: { origin: 'https://evil.example' },
        }),
      ),
    ).toBe(false);
  });
});

describe('JSON body reading', () => {
  it('parses valid JSON', async () => {
    await expect(readJsonBody(jsonRequest('{"a":1}'))).resolves.toEqual({ a: 1 });
  });

  it('rejects unsupported content types', async () => {
    await expect(
      readJsonBody(
        new Request('http://localhost:3000/api/x', {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body: 'hi',
        }),
      ),
    ).rejects.toMatchObject({ status: 415 });
  });

  it('rejects invalid JSON', async () => {
    await expect(readJsonBody(jsonRequest('{oops'))).rejects.toBeInstanceOf(HttpError);
  });

  it('rejects oversized bodies', async () => {
    const huge = JSON.stringify({ value: 'a'.repeat(20_000) });
    await expect(readJsonBody(jsonRequest(huge))).rejects.toMatchObject({ status: 413 });
  });

  it('rejects an oversized chunked body that declares no length', async () => {
    const chunk = new TextEncoder().encode('a'.repeat(4_000));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let index = 0; index < 10; index += 1) controller.enqueue(chunk);
        controller.close();
      },
    });
    const request = new Request('http://localhost:3000/api/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: stream,
      // @ts-expect-error -- required by Node for streaming request bodies.
      duplex: 'half',
    });
    await expect(readJsonBody(request)).rejects.toMatchObject({ status: 413 });
  });
});

describe('client IP extraction', () => {
  it('uses the first forwarded address', () => {
    const request = new Request('http://localhost:3000/api/x', {
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
    });
    expect(getClientIp(request)).toBe('203.0.113.5');
  });

  it('falls back to x-real-ip or unknown', () => {
    expect(
      getClientIp(
        new Request('http://localhost:3000/api/x', { headers: { 'x-real-ip': '198.51.100.7' } }),
      ),
    ).toBe('198.51.100.7');
    expect(getClientIp(new Request('http://localhost:3000/api/x'))).toBe('unknown');
  });
});
