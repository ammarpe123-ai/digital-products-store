import { getConfig } from '@/lib/config';
import { buildDeliveryFile } from '@/lib/delivery';
import { verifyDownloadToken } from '@/lib/downloads';
import { getClientIp } from '@/lib/http';
import { canDownloadOrder, getOrderByNumber, getProductById } from '@/lib/orders';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function plainError(status: number, message: string) {
  return new Response(message, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const config = getConfig();
  if (!config.downloadSecret) {
    return plainError(503, 'تحویل فایل در این محیط پیکربندی نشده است.');
  }

  const limit = rateLimit(`download:${getClientIp(request)}`, {
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (!limit.ok) {
    return new Response('تعداد درخواست‌ها بیش از حد مجاز است.', {
      status: 429,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': String(limit.retryAfterSeconds),
      },
    });
  }

  const { token } = await context.params;
  const payload = verifyDownloadToken(token, config.downloadSecret);
  if (!payload) {
    return plainError(404, 'لینک دانلود معتبر نیست یا منقضی شده است.');
  }

  const order = await getOrderByNumber(payload.o, config.dataDir);
  if (!order) {
    return plainError(404, 'لینک دانلود معتبر نیست یا منقضی شده است.');
  }

  if (!canDownloadOrder(order)) {
    return plainError(403, 'پرداخت این سفارش تأیید نشده است؛ دانلود مجاز نیست.');
  }

  if (!order.items.some((item) => item.productId === payload.p)) {
    return plainError(403, 'این محصول بخشی از سفارش نیست.');
  }

  const product = await getProductById(payload.p, config.dataDir);
  if (!product) {
    return plainError(404, 'محصول پیدا نشد.');
  }

  const file = buildDeliveryFile(order, product);

  return new Response(file.content, {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.fileName}"`,
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      'X-Demo-Content': 'true',
      'X-Robots-Tag': 'noindex',
    },
  });
}
