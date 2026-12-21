import { getConfig } from '@/lib/config';
import {
  RealDeliveryNotConfiguredError,
  resolveDeliveryFile,
  StorageNotConfiguredError,
} from '@/lib/delivery';
import { verifyDownloadToken } from '@/lib/downloads';
import { getClientIp } from '@/lib/http';
import {
  canDownloadOrder,
  getActiveEntitlement,
  getOrderByNumber,
  getProductById,
  getProductFileMetadata,
} from '@/lib/orders';
import { rateLimit } from '@/lib/rate-limit';
import { getPrivateStorage, StoredFileNotFoundError } from '@/lib/storage';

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

function safeFileName(value: string): string {
  const cleaned = value.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : 'download';
}

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const config = getConfig();
  if (!config.downloadSecret) {
    return plainError(503, 'تحویل فایل در این محیط پیکربندی نشده است.');
  }
  if (!config.database.configured) {
    return plainError(503, 'پایگاه داده پیکربندی نشده است؛ دانلود غیرفعال است.');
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

  const order = await getOrderByNumber(payload.o);
  if (!order) {
    return plainError(404, 'لینک دانلود معتبر نیست یا منقضی شده است.');
  }

  if (!canDownloadOrder(order)) {
    return plainError(403, 'پرداخت این سفارش تأیید نشده است؛ دانلود مجاز نیست.');
  }

  // Access is derived from a server-side entitlement, not from the token alone.
  const entitlement = await getActiveEntitlement({
    orderId: order.id,
    productId: payload.p,
  });
  if (!entitlement) {
    return plainError(403, 'این سفارش مجوز دانلود این محصول را ندارد.');
  }

  const product = await getProductById(payload.p);
  if (!product) {
    return plainError(404, 'محصول پیدا نشد.');
  }

  let file;
  try {
    file = await resolveDeliveryFile({
      order,
      product,
      file: await getProductFileMetadata(payload.p),
      storage: getPrivateStorage(config),
    });
  } catch (error) {
    if (error instanceof StorageNotConfiguredError || error instanceof RealDeliveryNotConfiguredError) {
      return plainError(503, 'تحویل این فایل در محیط فعلی پیکربندی نشده است.');
    }
    if (error instanceof StoredFileNotFoundError) {
      return plainError(404, 'فایل این محصول در دسترس نیست.');
    }
    throw error;
  }

  const length =
    typeof file.content === 'string'
      ? Buffer.byteLength(file.content, 'utf8')
      : file.content.byteLength;

  return new Response(file.content as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Content-Length': String(length),
      'Content-Disposition': `attachment; filename="${safeFileName(file.fileName)}"`,
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
      ...(file.demo ? { 'X-Demo-Content': 'true' } : {}),
    },
  });
}
