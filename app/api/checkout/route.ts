import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';\nimport { ORDER_ACCESS_COOKIE, ORDER_ACCESS_TTL_SECONDS, serializeOrderAccess } from '@/lib/order-cookie';
import { DatabaseNotConfiguredError } from '@/lib/db/client';
import { getClientIp, HttpError, isSameOrigin, readJsonBody } from '@/lib/http';
import { createOrder, OrderError, PaymentError } from '@/lib/orders';
import { initiateOrderPayment } from '@/lib/orders/payments';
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
  if (!config.database.configured) {
    return errorResponse(
      503,
      'DATABASE_NOT_CONFIGURED',
      'پایگاه دادهٔ سفارش‌ها پیکربندی نشده است؛ تکمیل سفارش غیرفعال است.',
    );
  }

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

  const demoMode = config.paymentProvider === 'mock' || (config.paymentProvider === 'zarinpal' && config.zarinpal.sandbox);\n  if (demoMode && parsed.data.acknowledgeDemo !== true) {
    return errorResponse(
      400,
      'DEMO_ACKNOWLEDGEMENT_REQUIRED',
      'برای پرداخت آزمایشی باید نمایشی بودن آن را تأیید کنید.',
    );
  }

  try {
    const { order, accessToken } = await createOrder({
      items: parsed.data.items,
      customer: parsed.data.customer,
    });

    const provider = createPaymentProvider(config);
    const initiation = await initiateOrderPayment({
      orderNumber: order.orderNumber,
      accessToken,
      provider,
    });

    const response = NextResponse.json(
      {
        ok: true,
        orderNumber: order.orderNumber,
        accessToken,
        paymentUrl: initiation.paymentUrl,
        demo: initiation.demo,
      },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set(ORDER_ACCESS_COOKIE, serializeOrderAccess(order.orderNumber, accessToken), {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      path: '/',
      maxAge: ORDER_ACCESS_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    if (error instanceof OrderError) {
      const clientError =
        error.code === 'INVALID_ITEMS' ||
        error.code === 'INVALID_CUSTOMER' ||
        error.code === 'PRODUCT_UNAVAILABLE';
      return errorResponse(clientError ? 400 : 500, error.code, error.message);
    }
    if (error instanceof PaymentError) {
      return errorResponse(503, error.code, error.message);
    }
    if (error instanceof DatabaseNotConfiguredError) {
      return errorResponse(503, error.code, 'پایگاه دادهٔ سفارش‌ها پیکربندی نشده است.');
    }
    console.error('checkout_failed', error instanceof Error ? error.message : 'unknown');
    return errorResponse(500, 'INTERNAL_ERROR', 'خطای داخلی رخ داد. دوباره تلاش کنید.');
  }
}
