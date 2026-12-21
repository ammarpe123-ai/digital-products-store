import { beforeEach, describe, expect, it } from 'vitest';
import { clearRateLimit, rateLimit, resetRateLimits } from '@/lib/rate-limit';

describe('rate limiter', () => {
  beforeEach(() => resetRateLimits());

  it('allows requests up to the limit', () => {
    const now = 1_000;
    expect(rateLimit('key', { limit: 2, windowMs: 1_000 }, now).ok).toBe(true);
    expect(rateLimit('key', { limit: 2, windowMs: 1_000 }, now).ok).toBe(true);
    const blocked = rateLimit('key', { limit: 2, windowMs: 1_000 }, now);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
  });

  it('resets after the window', () => {
    expect(rateLimit('key', { limit: 1, windowMs: 1_000 }, 0).ok).toBe(true);
    expect(rateLimit('key', { limit: 1, windowMs: 1_000 }, 500).ok).toBe(false);
    expect(rateLimit('key', { limit: 1, windowMs: 1_000 }, 1_001).ok).toBe(true);
  });

  it('keeps buckets separate and supports clearing', () => {
    expect(rateLimit('a', { limit: 1, windowMs: 1_000 }, 0).ok).toBe(true);
    expect(rateLimit('b', { limit: 1, windowMs: 1_000 }, 0).ok).toBe(true);
    expect(rateLimit('a', { limit: 1, windowMs: 1_000 }, 0).ok).toBe(false);
    clearRateLimit('a');
    expect(rateLimit('a', { limit: 1, windowMs: 1_000 }, 0).ok).toBe(true);
  });

  it('does not reset every limit when the bucket table fills up', () => {
    const now = 10_000;
    const victim = 'victim';
    expect(rateLimit(victim, { limit: 1, windowMs: 60_000 }, now).ok).toBe(true);
    expect(rateLimit(victim, { limit: 1, windowMs: 60_000 }, now).ok).toBe(false);

    for (let index = 0; index < 6_000; index += 1) {
      rateLimit(`flood-${index}`, { limit: 1, windowMs: 1_000 }, now);
    }

    // The flood evicts the oldest windows, but a still-active bucket must not
    // be silently cleared for everybody.
    expect(rateLimit('flood-5999', { limit: 1, windowMs: 1_000 }, now).ok).toBe(false);
  });
});
