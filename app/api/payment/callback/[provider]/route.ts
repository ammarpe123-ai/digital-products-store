import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { getClientIp, HttpError, readCallbackBody } from '@/lib/http';
import {
  findPaymentAttemptByIdempotencyKey,
  findPaymentAttemptByReference,
  PaymentError,
  settlePaymentAttempt,
} from '@/lib/orders/payments';
import { getPaymentCallbackVerifier } from '@/lib/payment/callbacks';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROVIDER_PATTERN = /^[a-z0-9][a-z0-9-]{1,31}$/;

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

/**
 * Provider callback endpoint.
 *
 * Deliberately does NOT enforce same-origin: a real gateway posts from its own
 * servers. Trust comes from the adapter's signature/status verification plus
 * the stored attempt binding (provider, reference, amount, currency), never
 * from the request shape.
 *
 * With no provider selected the verifier registry is empty, so every request
 * fails closed with `PAYMENT_NOT_CONFIGURED` and no database write happens.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (!PROVIDER_PATTERN.test(provider)) {
    return errorResponse(404, 'NOT_FOUND', 'درگاه پرداخت ناشناخته است.');
  }

  const config = getConfig();
  if (!config.database.configured) {
    return errorResponse(503, 'DATABASE_NOT_CONFIGURED', 'پایگاه داده پیکربندی نشده است.');
  }

  const limit = rateLimit(`payment-callback:${provider}:${getClientIp(request)}`, {
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!limit.ok) {
    return errorResponse(429, 'RATE_LIMITED', 'تعداد درخواست‌ها بیش از حد مجاز است.');
  }

  const verifier = getPaymentCallbackVerifier(provider);
  if (!verifier) {
    return errorResponse(
      503,
      'PAYMENT_NOT_CONFIGURED',
      'درگاه پرداخت انتخاب و پیکربندی نشده است.',
    );
  }

  let body;
  try {
    body = await readCallbackBody(request);
  } catch (error) {
    if (error instanceof HttpError) {
      return errorResponse(error.status, error.code, error.message);
    }
    throw error;
  }

  try {
    const verification = await verifier.verify({
      providerId: provider,
      headers: request.headers,
      rawBody: body.rawBody,
      fields: body.fields,
      findAttempt: async ({ reference, idempotencyKey }) => {
        if (reference) {
          return findPaymentAttemptByReference({ providerId: provider, reference });
        }
        if (idempotencyKey) {
          return findPaymentAttemptByIdempotencyKey({ idempotencyKey });
        }
        return null;
      },
    });

    if (!verification.ok) {
      return errorResponse(400, verification.code, verification.message);
    }

    const attempt =
      (await findPaymentAttemptByReference({
        providerId: provider,
        reference: verification.value.reference,
      })) ??
      (body.fields.idempotency_key
        ? await findPaymentAttemptByIdempotencyKey({
            idempotencyKey: body.fields.idempotency_key,
          })
        : null);

    if (!attempt) {
      // Acknowledge without leaking whether the reference exists, and never
      // create an order or entitlement from an unmatched callback.
      return NextResponse.json(
        { ok: true, matched: false },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const settled = await settlePaymentAttempt({
      attemptId: attempt.id,
      verification: {
        providerId: verification.value.providerId,
        reference: verification.value.reference,
        amountToman: verification.value.amountToman,
        currency: verification.value.currency,
        demo: verification.value.demo,
        verifiedAt: new Date(verification.value.verifiedAt),
      },
    });

    return NextResponse.json(
      { ok: true, matched: true, duplicate: settled.duplicate },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof PaymentError) {
      return errorResponse(400, error.code, error.message);
    }
    console.error('payment_callback_failed', error instanceof Error ? error.message : 'unknown');
    return errorResponse(500, 'INTERNAL_ERROR', 'خطای داخلی رخ داد.');
  }
}
