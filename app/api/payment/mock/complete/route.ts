import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { getClientIp, HttpError, isSameOrigin, readJsonBody } from '@/lib/http';
import { ORDER_ACCESS_COOKIE, ORDER_ACCESS_TTL_SECONDS, serializeOrderAccess } from '@/lib/order-cookie';
import { markDemoPaid, OrderError, PaymentError } from '@/lib/orders';
import { rateLimit } from '@/lib/rate-limit';
import { demoPaymentSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { 'Cache-Control': 'no-store' } },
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
      'پایگاه دادهٔ سفارش‌ها پیکربندی نشده است.',
    );
  }
  if (config.paymentProvider !== 'mock' || !config.demoPaymentsEnabled) {
    return errorResponse(
      503,
      'PAYMENT_NOT_CONFIGURED',
      'پرداخت آزمایشی در این محیط فعال نیست.',
    );
  }

  const limit = rateLimit(`demo-pay:${getClientIp(request)}`, {
    limit: 15,
    windowMs: 60 * 1000,
  });
  if (!limit.ok) {
    return errorResponse(429, 'RATE_LIMITED', 'تعداد درخواست‌ها بیش از حد مجاز است.');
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

  const parsed = demoPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, 'INVALID_INPUT', 'اطلاعات پرداخت نامعتبر است.');
  }

  try {
    // Idempotent: a repeated confirmation returns 200 without a second payment
    // event, a second status change, or a second entitlement.
    const { order, duplicate } = await markDemoPaid(
      parsed.data.orderNumber,
      parsed.data.accessToken,
    );

    const response = NextResponse.json(
      {
        ok: true,
        demo: true,
        duplicate,
        redirectUrl: `/orders/${order.orderNumber}`,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set(
      ORDER_ACCESS_COOKIE,
      serializeOrderAccess(order.orderNumber, parsed.data.accessToken),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.isProduction,
        path: '/',
        maxAge: ORDER_ACCESS_TTL_SECONDS,
      },
    );
    return response;
  } catch (error) {
    if (error instanceof OrderError) {
      return errorResponse(400, error.code, error.message);
    }
    if (error instanceof PaymentError) {
      return errorResponse(400, error.code, error.message);
    }
    console.error('demo_payment_failed', error instanceof Error ? error.message : 'unknown');
    return errorResponse(500, 'INTERNAL_ERROR', 'خطای داخلی رخ داد.');
  }
}
