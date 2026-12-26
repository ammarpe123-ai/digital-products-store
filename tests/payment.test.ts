import { describe, expect, it } from 'vitest';
import type { AppConfig } from '@/lib/config';
import { hashAccessToken } from '@/lib/orders';
import { createPaymentProvider, isLivePaymentEnabled } from '@/lib/payment';
import { MockSandboxPaymentProvider } from '@/lib/payment/mock';
import { NotConfiguredPaymentProvider } from '@/lib/payment/not-configured';
import type { Order } from '@/lib/types';

const accessToken = 't'.repeat(43);

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    isProduction: false,
    demoPaymentsEnabled: true,
    paymentProvider: 'mock',
    livePaymentsEnabled: false,
    zarinpal: { configured: false, merchantId: null, sandbox: false, siteUrl: null },
    admin: { enabled: false, passwordHash: null, sessionSecret: null },
    downloadSecret: 'd'.repeat(48),
    database: { configured: true },
    storage: { provider: 'none', directory: null, configured: false },
    warnings: [],
    ...overrides,
  };
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    orderNumber: 'DP-ABC12345',
    items: [],
    subtotalToman: 480_000,
    totalToman: 480_000,
    customer: { fullName: 'کاربر نمونه', email: 'demo@example.com' },
    status: 'awaiting_payment',
    payment: { providerId: 'none', demo: false, status: 'none' },
    demo: true,
    accessTokenHash: hashAccessToken(accessToken),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('not-configured provider', () => {
  it('fails closed for initiation and verification', async () => {
    const provider = new NotConfiguredPaymentProvider();
    const initiation = await provider.initiate({ order: makeOrder(), accessToken });
    const verification = await provider.verify({ order: makeOrder(), accessToken });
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
    const result = await provider.initiate({ order: makeOrder(), accessToken });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.demo).toBe(true);
      expect(result.value.mode).toBe('sandbox');
      expect(result.value.paymentUrl).toContain('/demo/payment?order=DP-ABC12345');
    }
  });

  it('verifies only a matching access token in an awaiting-payment state', async () => {
    const provider = new MockSandboxPaymentProvider(makeConfig());
    const wrong = await provider.verify({ order: makeOrder(), accessToken: 'x'.repeat(43) });
    expect(wrong.ok).toBe(false);

    const paid = await provider.verify({ order: makeOrder(), accessToken });
    expect(paid.ok).toBe(true);
    if (paid.ok) {
      expect(paid.value.demo).toBe(true);
      expect(paid.value.amountToman).toBe(480_000);
      expect(paid.value.currency).toBe('IRT');
    }

    const wrongState = await provider.verify({
      order: makeOrder({ status: 'demo_paid' }),
      accessToken,
    });
    expect(wrongState.ok).toBe(false);
  });
});

describe('live payment gate', () => {
  it('keeps real payments disabled so no code path can set paid', () => {
    expect(isLivePaymentEnabled(makeConfig())).toBe(false);
    expect(isLivePaymentEnabled(makeConfig({ isProduction: true }))).toBe(false);
    expect(isLivePaymentEnabled(makeConfig({ paymentProvider: 'none' }))).toBe(false);
  });
});
