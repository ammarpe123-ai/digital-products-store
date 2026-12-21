import type { AppConfig } from '@/lib/config';
import type { Order } from '@/lib/types';
import { verifyOrderAccess } from '@/lib/orders/access';
import type {
  PaymentInitiation,
  PaymentProvider,
  PaymentResult,
  PaymentVerification,
} from '@/lib/payment/types';

/**
 * Sandbox adapter for local development only. It never moves money and every
 * surface it powers is labelled as a demo. It refuses to operate unless the
 * config explicitly enabled demo payments outside production.
 */
export class MockSandboxPaymentProvider implements PaymentProvider {
  readonly id = 'mock-sandbox';
  readonly mode = 'sandbox' as const;
  readonly demo = true;

  constructor(private readonly config: AppConfig) {}

  private isAvailable(): boolean {
    return (
      this.config.demoPaymentsEnabled &&
      !this.config.isProduction &&
      this.config.paymentProvider === 'mock'
    );
  }

  async initiate(input: {
    order: Order;
    accessToken: string;
  }): Promise<PaymentResult<PaymentInitiation>> {
    if (!this.isAvailable()) {
      return {
        ok: false,
        code: 'PAYMENT_NOT_CONFIGURED',
        message: 'پرداخت آزمایشی در این محیط فعال نیست.',
      };
    }
    return {
      ok: true,
      value: {
        providerId: this.id,
        mode: this.mode,
        demo: true,
        paymentUrl: `/demo/payment?order=${encodeURIComponent(input.order.orderNumber)}`,
        reference: `demo-${input.order.orderNumber}`,
      },
    };
  }

  async verify(input: {
    order: Order;
    accessToken: string;
  }): Promise<PaymentResult<PaymentVerification>> {
    if (!this.isAvailable()) {
      return {
        ok: false,
        code: 'PAYMENT_NOT_CONFIGURED',
        message: 'پرداخت آزمایشی در این محیط فعال نیست.',
      };
    }
    if (!verifyOrderAccess(input.order, input.accessToken)) {
      return {
        ok: false,
        code: 'PAYMENT_FAILED',
        message: 'دسترسی به سفارش تأیید نشد.',
      };
    }
    if (input.order.status !== 'awaiting_payment') {
      return {
        ok: false,
        code: 'PAYMENT_FAILED',
        message: 'این سفارش در وضعیت قابل پرداخت نیست.',
      };
    }
    return {
      ok: true,
      value: {
        providerId: this.id,
        demo: true,
        reference: `demo-${input.order.orderNumber}`,
        amountToman: input.order.totalToman,
        currency: 'IRT',
        verifiedAt: new Date().toISOString(),
      },
    };
  }
}
