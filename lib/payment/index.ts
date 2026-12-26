import type { AppConfig } from '@/lib/config';
import { MockSandboxPaymentProvider } from '@/lib/payment/mock';
import { NotConfiguredPaymentProvider } from '@/lib/payment/not-configured';
import { ZarinPalPaymentProvider } from '@/lib/payment/zarinpal';
import type { PaymentProvider } from '@/lib/payment/types';

export * from '@/lib/payment/types';

export function createPaymentProvider(config: AppConfig): PaymentProvider {
  if (config.paymentProvider === 'mock' && config.demoPaymentsEnabled && !config.isProduction) {
    return new MockSandboxPaymentProvider(config);
  }
  if (config.paymentProvider === 'zarinpal' && config.zarinpal.configured) {
    return new ZarinPalPaymentProvider(config);
  }
  return new NotConfiguredPaymentProvider();
}

export function isLivePaymentEnabled(config: AppConfig): boolean {
  return config.paymentProvider === 'zarinpal' && config.zarinpal.configured && config.livePaymentsEnabled && !config.zarinpal.sandbox;
}
