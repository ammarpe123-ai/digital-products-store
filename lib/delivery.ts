import type { Order, PublicProduct } from '@/lib/types';

export interface DeliveryFile {
  fileName: string;
  contentType: string;
  content: string;
  demo: true;
}

/**
 * Single delivery boundary. The only implementation today is a demo text
 * placeholder; a real implementation must read the purchased file from
 * private object storage after the order is verified as paid. Never expose a
 * storage path or public URL to the client.
 */
export function buildDeliveryFile(order: Order, product: PublicProduct): DeliveryFile {
  if (!order.demo) {
    throw new Error('REAL_DELIVERY_NOT_IMPLEMENTED');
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
