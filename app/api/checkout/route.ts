import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { getClientIp, HttpError, isSameOrigin, readJsonBody } from '@/lib/http';
import { createOrder, OrderError } from '@/lib/orders';
import { createPaymentProvider } from '@/lib/payment';
import { rateLimit } from '@/lib/rate-limit';
import { checkoutSchema, firstIssue } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function errorResponse(
  status: number,
  code: string,
  message: string,
  headers: Record<string, string> = {},
) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { 'Cache-Control': 'no-store', ...headers } },
  );
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse(403, 'FORBIDDEN_ORIGIN', 'منبع درخواست معتبر نیست.');
  }

  const config = getConfig();
  const limit = rateLimit(`checkout:${getClientIp(request)}`, {
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.ok) {
    return errorResponse(429, 'RATE_LIMITED', 'تعداد درخواست‌ها بیش از حد مجاز است.', {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  if (config.paymentProvider === 'none') {
    return errorResponse(
      503,
      'PAYMENT_NOT_CONFIGURED',
      'درگاه پرداخت واقعی پیکربندی نشده است؛ تکمیل سفارش غیرفعال است.',
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof HttpError) {
      return errorResponse(error.status, error.code, error.message);
    }
    throw error;
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, 'INVALID_INPUT', firstIssue(parsed.error));
  }

  if (config.paymentProvider === 'mock' && parsed.data.acknowledgeDemo !== true) {
    return errorResponse(
      400,
      'DEMO_ACKNOWLEDGEMENT_REQUIRED',
      'برای پرداخت آزمایشی باید نمایشی بودن آن را تأیید کنید.',
    );
  }

  try {
    const { order, accessToken } = await createOrder(
      { items: parsed.data.items, customer: parsed.data.customer },
      { dataDir: config.dataDir },
    );
    const provider = createPaymentProvider(config);
    const initiation = await provider.initiate({ order, accessToken });

    if (!initiation.ok) {
      return errorResponse(503, initiation.code, initiation.message);
    }

    return NextResponse.json(
      {
        ok: true,
        orderNumber: order.orderNumber,
        accessToken,
        paymentUrl: initiation.value.paymentUrl,
        demo: initiation.value.demo,
      },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof OrderError) {
      const clientError =
        error.code === 'INVALID_ITEMS' ||
        error.code === 'INVALID_CUSTOMER' ||
        error.code === 'PRODUCT_UNAVAILABLE';
      return errorResponse(clientError ? 400 : 500, error.code, error.message);
    }
    console.error('checkout_failed', error instanceof Error ? error.message : 'unknown');
    return errorResponse(500, 'INTERNAL_ERROR', 'خطای داخلی رخ داد. دوباره تلاش کنید.');
  }
}
