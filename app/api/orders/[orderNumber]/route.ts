import { NextResponse } from 'next/server';
import { getClientIp } from '@/lib/http';
import { getOrderForAccess } from '@/lib/orders';
import { rateLimit } from '@/lib/rate-limit';
import type { Order } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ORDER_NUMBER_PATTERN = /^DP-[A-Z0-9]{6,16}$/;

function publicOrder(order: Order) {
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    demo: order.demo,
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      unitPriceToman: item.unitPriceToman,
      lineTotalToman: item.lineTotalToman,
    })),
    subtotalToman: order.subtotalToman,
    totalToman: order.totalToman,
    payment: {
      providerId: order.payment.providerId,
      demo: order.payment.demo,
      status: order.payment.status,
    },
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const limit = rateLimit(`order-read:${getClientIp(request)}`, {
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'تعداد درخواست‌ها بیش از حد مجاز است.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(limit.retryAfterSeconds) } },
    );
  }

  const { orderNumber } = await context.params;
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'سفارش پیدا نشد.' } },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const token = request.headers.get('x-order-token') ?? '';
  const order = await getOrderForAccess(orderNumber, token);
  if (!order) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'سفارش پیدا نشد.' } },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return NextResponse.json(publicOrder(order), {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}
