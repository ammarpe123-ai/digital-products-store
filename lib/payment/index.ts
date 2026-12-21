import type { AppConfig } from '@/lib/config';
import { MockSandboxPaymentProvider } from '@/lib/payment/mock';
import { NotConfiguredPaymentProvider } from '@/lib/payment/not-configured';
import type { PaymentProvider } from '@/lib/payment/types';

export * from '@/lib/payment/types';

export function createPaymentProvider(config: AppConfig): PaymentProvider {
  if (config.paymentProvider === 'mock' && config.demoPaymentsEnabled && !config.isProduction) {
    return new MockSandboxPaymentProvider(config);
  }
  return new NotConfiguredPaymentProvider();
}

/**
 * Single switch between "demo only" and real money. It stays `false` until a
 * real provider adapter is registered in `lib/payment` and the owner has
 * supplied credentials; nothing in this repository can set an order to `paid`
 * while it is false.
 */
export function isLivePaymentEnabled(_config: AppConfig): boolean {
  return false;
}
