import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { ORDER_ACCESS_COOKIE, parseOrderAccess } from '@/lib/order-cookie';
import { getOrderForAccess } from '@/lib/orders';
import { findPaymentAttemptByReference, settlePaymentAttempt } from '@/lib/orders/payments';
import { getPaymentCallbackVerifier } from '@/lib/payment/callbacks';
import '@/lib/payment/zarinpal-callback';
import { getClientIp } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ORDER_PATTERN = /^DP-[A-Z0-9]{6,16}$/;

function redirect(request: Request, path: string) {
  const response = NextResponse.redirect(new URL(path, request.url), 303);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderNumber = url.searchParams.get('order') ?? '';
  const authority = url.searchParams.get('Authority') ?? '';
  const status = url.searchParams.get('Status') ?? '';

  if (!ORDER_PATTERN.test(orderNumber)) return redirect(request, '/checkout?payment=invalid');
  const limit = rateLimit(`zarinpal-callback:${getClientIp(request)}`, { limit: 30, windowMs: 60_000 });
  if (!limit.ok) return redirect(request, `/orders/${orderNumber}?payment=retry`);

  const cookieStore = await cookies();
  const access = parseOrderAccess(cookieStore.get(ORDER_ACCESS_COOKIE)?.value);
  if (!access || access.orderNumber !== orderNumber) {
    return redirect(request, '/checkout?payment=access_missing');
  }
  const authorizedOrder = await getOrderForAccess(orderNumber, access.accessToken);
  if (!authorizedOrder) return redirect(request, '/checkout?payment=access_invalid');
  if (status !== 'OK') return redirect(request, `/orders/${orderNumber}?payment=cancelled`);

  const config = getConfig();
  if (!config.database.configured) return redirect(request, '/checkout?payment=database_unavailable');
  const verifier = getPaymentCallbackVerifier('zarinpal');
  if (!verifier) return redirect(request, `/orders/${orderNumber}?payment=not_configured`);

  const verification = await verifier.verify({
    providerId: 'zarinpal',
    headers: request.headers,
    rawBody: '',
    fields: { Authority: authority, Status: status },
    findAttempt: async ({ reference, idempotencyKey }) => {
      if (reference) return findPaymentAttemptByReference({ providerId: 'zarinpal', reference });
      if (idempotencyKey) return null;
      return null;
    },
  });
  if (!verification.ok) return redirect(request, `/orders/${orderNumber}?payment=verification_failed`);

  const attempt = await findPaymentAttemptByReference({ providerId: 'zarinpal', reference: verification.value.reference });
  if (!attempt || attempt.orderNumber !== orderNumber) {
    return redirect(request, `/orders/${orderNumber}?payment=attempt_not_found`);
  }

  try {
    await settlePaymentAttempt({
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
    return redirect(request, `/orders/${orderNumber}?payment=verified`);
  } catch {
    return redirect(request, `/orders/${orderNumber}?payment=settlement_failed`);
  }
}
