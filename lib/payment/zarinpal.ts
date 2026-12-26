import type { AppConfig } from '@/lib/config';
import type { Order } from '@/lib/types';
import type { PaymentInitiation, PaymentProvider, PaymentResult, PaymentVerification } from '@/lib/payment/types';

type ZarinPalRequestResponse = { data?: { code?: number; authority?: string }; errors?: { code?: number; message?: string } };

export function tomanToRial(amountToman: number): number | null {
  if (!Number.isSafeInteger(amountToman) || amountToman <= 0) return null;
  const rial = amountToman * 10;
  return Number.isSafeInteger(rial) && rial >= 10_000 ? rial : null;
}

export class ZarinPalPaymentProvider implements PaymentProvider {
  readonly id = 'zarinpal';
  readonly mode: 'sandbox' | 'live';
  readonly demo: boolean;

  constructor(private readonly config: AppConfig) {
    this.mode = config.zarinpal.sandbox ? 'sandbox' : 'live';
    this.demo = config.zarinpal.sandbox;
  }

  async initiate(input: { order: Order; accessToken: string }): Promise<PaymentResult<PaymentInitiation>> {
    const { merchantId, siteUrl, configured, sandbox } = this.config.zarinpal;
    if (!configured || !merchantId || !siteUrl) {
      return { ok: false, code: 'PAYMENT_NOT_CONFIGURED', message: 'درگاه زرین‌پال پیکربندی نشده است.' };
    }
    const amount = tomanToRial(input.order.totalToman);
    if (!amount || amount < 1000) {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'مبلغ سفارش برای درگاه معتبر نیست.' };
    }
    const callback = new URL('/api/payment/zarinpal/callback', siteUrl);
    callback.searchParams.set('order', input.order.orderNumber);
    const payload = {
      merchant_id: merchantId,
      amount,
      currency: 'IRR',
      callback_url: callback.toString(),
      description: `خرید سفارش ${input.order.orderNumber}`,
      metadata: {
        email: input.order.customer.email,
        ...(input.order.customer.phone ? { mobile: input.order.customer.phone } : {}),
      },
    };
    const endpoint = sandbox
      ? 'https://sandbox.zarinpal.com/pg/v4/payment/request.json'
      : 'https://api.zarinpal.com/pg/v4/payment/request.json';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000),
        cache: 'no-store',
      });
      const result = await response.json() as ZarinPalRequestResponse;
      const authority = result.data?.authority;
      if (!response.ok || result.data?.code !== 100 || !authority || !/^[A-Za-z0-9_-]{8,64}$/.test(authority)) {
        return { ok: false, code: 'PAYMENT_FAILED', message: result.errors?.message ?? 'ساخت درخواست پرداخت در زرین‌پال ناموفق بود.' };
      }
      const paymentUrl = sandbox
        ? `https://sandbox.zarinpal.com/pg/StartPay/${encodeURIComponent(authority)}`
        : `https://www.zarinpal.com/pg/StartPay/${encodeURIComponent(authority)}`;
      return { ok: true, value: { providerId: this.id, mode: this.mode, demo: this.demo, paymentUrl, reference: authority } };
    } catch {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'ارتباط با درگاه پرداخت برقرار نشد؛ دوباره تلاش کنید.' };
    }
  }

  async verify(_input: { order: Order; accessToken: string }): Promise<PaymentResult<PaymentVerification>> {
    return { ok: false, code: 'PAYMENT_NOT_CONFIGURED', message: 'تأیید زرین‌پال فقط از مسیر بازگشت و استعلام سرور انجام می‌شود.' };
  }
}
