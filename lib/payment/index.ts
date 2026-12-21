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
