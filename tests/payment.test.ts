import { describe, expect, it } from 'vitest';
import type { AppConfig } from '@/lib/config';
import { hashAccessToken } from '@/lib/orders';
import { createPaymentProvider } from '@/lib/payment';
import { MockSandboxPaymentProvider } from '@/lib/payment/mock';
import { NotConfiguredPaymentProvider } from '@/lib/payment/not-configured';

const accessToken = 't'.repeat(43);

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    isProduction: false,
    demoPaymentsEnabled: true,
    paymentProvider: 'mock',
    admin: { enabled: false, passwordHash: null, sessionSecret: null },
    downloadSecret: 'd'.repeat(48),
    dataDir: '/tmp/dps-payment-test',
    warnings: [],
    ...overrides,
  };
}

const order = {
  orderNumber: 'DP-ABC12345',
  accessTokenHash: hashAccessToken(accessToken),
  status: 'awaiting_payment',
};

describe('not-configured provider', () => {
  it('fails closed for initiation and verification', async () => {
    const provider = new NotConfiguredPaymentProvider();
    const initiation = await provider.initiate({ order: order as never, accessToken });
    const verification = await provider.verify({ order: order as never, accessToken });
    expect(initiation.ok).toBe(false);
    expect(verification.ok).toBe(false);
    if (!initiation.ok) expect(initiation.code).toBe('PAYMENT_NOT_CONFIGURED');
  });

  it('is selected whenever demo mode is off', () => {
    expect(createPaymentProvider(makeConfig({ demoPaymentsEnabled: false }))).toBeInstanceOf(
      NotConfiguredPaymentProvider,
    );
    expect(createPaymentProvider(makeConfig({ paymentProvider: 'none' }))).toBeInstanceOf(
      NotConfiguredPaymentProvider,
    );
  });
});

describe('mock sandbox provider', () => {
  it('never activates in production, even with the demo flag', () => {
    expect(createPaymentProvider(makeConfig({ isProduction: true }))).toBeInstanceOf(
      NotConfiguredPaymentProvider,
    );
    expect(createPaymentProvider(makeConfig({ demoPaymentsEnabled: false }))).toBeInstanceOf(
      NotConfiguredPaymentProvider,
    );
  });

  it('returns a demo payment URL when enabled', async () => {
    const provider = new MockSandboxPaymentProvider(makeConfig());
    const result = await provider.initiate({ order: order as never, accessToken });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.demo).toBe(true);
      expect(result.value.mode).toBe('sandbox');
      expect(result.value.paymentUrl).toContain('/demo/payment?order=DP-ABC12345');
    }
  });

  it('verifies only a matching access token in an awaiting-payment state', async () => {
    const provider = new MockSandboxPaymentProvider(makeConfig());
    const wrong = await provider.verify({ order: order as never, accessToken: 'x'.repeat(43) });
    expect(wrong.ok).toBe(false);

    const paid = await provider.verify({ order: order as never, accessToken });
    expect(paid.ok).toBe(true);
    if (paid.ok) expect(paid.value.demo).toBe(true);

    const wrongState = await provider.verify({
      order: { ...order, status: 'demo_paid' } as never,
      accessToken,
    });
    expect(wrongState.ok).toBe(false);
  });
});
