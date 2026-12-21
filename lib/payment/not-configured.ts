import type { PaymentProvider, PaymentResult } from '@/lib/payment/types';
import type { Order } from '@/lib/types';

/**
 * Safe default when no real Iranian payment provider has been selected and
 * configured. Every operation fails closed: checkout stays disabled and no
 * order can be marked as paid.
 */
export class NotConfiguredPaymentProvider implements PaymentProvider {
  readonly id = 'none' as const;
  readonly mode = 'disabled' as const;
  readonly demo = false;

  private failure<T>(): PaymentResult<T> {
    return {
      ok: false,
      code: 'PAYMENT_NOT_CONFIGURED',
      message:
        'درگاه پرداخت واقعی هنوز پیکربندی نشده است. تکمیل سفارش در این نسخه غیرفعال است.',
    };
  }

  async initiate(_input: { order: Order; accessToken: string }): Promise<PaymentResult<never>> {
    return this.failure();
  }

  async verify(_input: { order: Order; accessToken: string }): Promise<PaymentResult<never>> {
    return this.failure();
  }
}
