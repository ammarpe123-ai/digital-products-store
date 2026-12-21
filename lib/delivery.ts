import type { ProductFileMetadata } from '@/lib/orders/catalog';
import {
  StorageNotConfiguredError,
  type PrivateStorageAdapter,
} from '@/lib/storage/types';
import type { Order, PublicProduct } from '@/lib/types';

export interface DeliveryFile {
  fileName: string;
  contentType: string;
  content: Uint8Array | string;
  demo: boolean;
}

export class RealDeliveryNotConfiguredError extends Error {
  readonly code = 'DELIVERY_NOT_CONFIGURED';

  constructor() {
    super('Real delivery is not configured for this product.');
    this.name = 'RealDeliveryNotConfiguredError';
  }
}

/**
 * Demo delivery: an unmistakable text placeholder. It is the only file this
 * repository can serve, and it is produced solely from server-side order data.
 */
export function buildDeliveryFile(order: Order, product: PublicProduct): DeliveryFile {
  if (!order.demo) {
    throw new RealDeliveryNotConfiguredError();
  }
  const lines = [
    'فایل نمایشی — این محصول واقعی نیست',
    '=================================',
    '',
    `شمارهٔ سفارش: ${order.orderNumber}`,
    `محصول: ${product.name}`,
    `نسخهٔ نمایشی: ${product.version}`,
    `وضعیت سفارش: ${order.status}`,
    '',
    'این فایل فقط برای آزمایش جریان تحویل پس از پرداخت آزمایشی ساخته شده است.',
    'هیچ فایل تجاری، قالب یا محتوای دارای مجوز در این بسته وجود ندارد.',
    'در نسخهٔ عملیاتی، فایل اصلی تنها پس از تأیید سمت سرور درگاه پرداخت',
    'از فضای ذخیره‌سازی خصوصی و با لینک کوتاه‌عمر تحویل داده می‌شود.',
    '',
    `زمان ساخت: ${new Date().toISOString()}`,
  ];
  return {
    fileName: `${product.slug}-demo.txt`,
    contentType: 'text/plain; charset=utf-8',
    content: `${lines.join('\n')}\n`,
    demo: true,
  };
}

/**
 * Single delivery boundary. The caller must already have verified the order
 * state and the entitlement; this function only chooses demo text or a private
 * file read. It never returns a storage path or a permanent URL.
 */
export async function resolveDeliveryFile(input: {
  order: Order;
  product: PublicProduct;
  file: ProductFileMetadata | null;
  storage: PrivateStorageAdapter;
}): Promise<DeliveryFile> {
  if (input.order.demo) {
    return buildDeliveryFile(input.order, input.product);
  }

  if (!input.file) {
    throw new RealDeliveryNotConfiguredError();
  }

  const bytes = await input.storage.read(input.file.storageKey);
  return {
    fileName: input.file.fileName,
    contentType: input.file.contentType,
    content: bytes,
    demo: false,
  };
}

export { StorageNotConfiguredError };
