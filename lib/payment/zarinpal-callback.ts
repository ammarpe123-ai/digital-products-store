import { getConfig } from '@/lib/config';
import { findPaymentAttemptByReference } from '@/lib/orders/payments';
import { registerPaymentCallbackVerifier } from '@/lib/payment/callbacks';
import { tomanToRial } from '@/lib/payment/zarinpal';

type VerifyResponse = { data?: { code?: number }; errors?: { code?: number; message?: string } };

registerPaymentCallbackVerifier({
  providerId: 'zarinpal',
  async verify({ fields, findAttempt }) {
    const config = getConfig();
    if (config.paymentProvider !== 'zarinpal' || !config.zarinpal.configured || !config.zarinpal.merchantId) {
      return { ok: false, code: 'PAYMENT_NOT_CONFIGURED', message: 'درگاه زرین‌پال پیکربندی نشده است.' };
    }
    const status = fields.Status ?? fields.status ?? '';
    const authority = fields.Authority ?? fields.authority ?? '';
    if (status !== 'OK' || !/^[A-Za-z0-9_-]{8,64}$/.test(authority)) {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'بازگشت پرداخت معتبر یا موفق نیست.' };
    }
    const attempt = await findAttempt({ reference: authority });
    if (!attempt || attempt.providerId !== 'zarinpal' || !['initiated', 'verified'].includes(attempt.status)) {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'تلاش پرداخت متناظر پیدا نشد.' };
    }
    const amount = tomanToRial(attempt.amountToman);
    if (!amount) return { ok: false, code: 'PAYMENT_FAILED', message: 'مبلغ ذخیره‌شدهٔ سفارش معتبر نیست.' };
    const endpoint = config.zarinpal.sandbox
      ? 'https://sandbox.zarinpal.com/pg/v4/payment/verify.json'
      : 'https://api.zarinpal.com/pg/v4/payment/verify.json';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ merchant_id: config.zarinpal.merchantId, amount, authority }),
        signal: AbortSignal.timeout(12000),
        cache: 'no-store',
      });
      const result = await response.json() as VerifyResponse;
      if (!response.ok || ![100, 101].includes(result.data?.code ?? 0)) {
        return { ok: false, code: 'PAYMENT_FAILED', message: result.errors?.message ?? 'تأیید پرداخت در زرین‌پال انجام نشد.' };
      }
      return {
        ok: true,
        value: {
          providerId: 'zarinpal',
          demo: config.zarinpal.sandbox,
          reference: authority,
          amountToman: attempt.amountToman,
          currency: attempt.currency,
          verifiedAt: new Date().toISOString(),
        },
      };
    } catch {
      return { ok: false, code: 'PAYMENT_FAILED', message: 'استعلام پرداخت از زرین‌پال ناموفق بود.' };
    }
  },
});
