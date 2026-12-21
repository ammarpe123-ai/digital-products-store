import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { DatabaseUnavailableNotice } from '@/components/database-unavailable-notice';
import { StatusBadge } from '@/components/status-badge';
import { getConfig } from '@/lib/config';
import { createDownloadToken, DOWNLOAD_TOKEN_TTL_SECONDS } from '@/lib/downloads';
import { formatDateTimeFa, maskEmail, PAYMENT_PROVIDER_LABELS } from '@/lib/labels';
import { formatNumberFa, formatToman } from '@/lib/money';
import { ORDER_ACCESS_COOKIE, parseOrderAccess } from '@/lib/order-cookie';
import { canDownloadOrder, getOrderForAccess } from '@/lib/orders';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ orderNumber: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderNumber } = await params;
  return {
    title: `سفارش ${orderNumber}`,
    robots: { index: false, follow: false },
  };
}

function AccessProblem() {
  return (
    <div className="container-page py-16">
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-black">دسترسی به این سفارش معتبر نیست</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          لینک سفارش ممکن است منقضی شده باشد یا در این مرورگر باز نشده باشد. برای دیدن سفارش،
          از همان مرورگری استفاده کنید که سفارش را ساخته است.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/products" className="btn btn-primary">
            دیدن محصولات
          </Link>
          <Link href="/cart" className="btn btn-secondary">
            سبد خرید
          </Link>
        </div>
      </div>
    </div>
  );
}

export default async function OrderPage({ params }: PageProps) {
  const { orderNumber } = await params;
  const cookieStore = await cookies();
  const access = parseOrderAccess(cookieStore.get(ORDER_ACCESS_COOKIE)?.value);
  if (!access || access.orderNumber !== orderNumber) {
    return <AccessProblem />;
  }

  if (!getConfig().database.configured) {
    return (
      <div className="container-page py-16">
        <DatabaseUnavailableNotice />
      </div>
    );
  }

  const order = await getOrderForAccess(orderNumber, access.accessToken);
  if (!order) {
    return <AccessProblem />;
  }

  const config = getConfig();
  const downloadable = canDownloadOrder(order);
  const downloadUrls = new Map<string, string>();
  if (downloadable && config.downloadSecret) {
    for (const item of order.items) {
      downloadUrls.set(
        item.productId,
        `/api/downloads/${createDownloadToken({
          orderNumber: order.orderNumber,
          productId: item.productId,
          secret: config.downloadSecret,
        })}`,
      );
    }
  }

  return (
    <div className="container-page py-12">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-ink-soft">سفارش</p>
            <h1 dir="ltr" className="text-right text-2xl font-black tracking-wide">
              {order.orderNumber}
            </h1>
          </div>
          <StatusBadge status={order.status} />
        </div>

        {order.status === 'awaiting_payment' ? (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-950"
          >
            پرداخت این سفارش هنوز تأیید نشده است. تا تأیید سمت سرور، هیچ لینک دانلودی ساخته
            نمی‌شود.{' '}
            <Link href="/checkout" className="font-bold underline">
              بازگشت به تکمیل سفارش
            </Link>
          </div>
        ) : null}

        {order.status === 'cancelled' ? (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-stone-300 bg-stone-100 p-4 text-sm text-stone-800"
          >
            این سفارش لغو شده است.
          </div>
        ) : null}

        {order.payment.demo && order.status !== 'awaiting_payment' && order.status !== 'cancelled' ? (
          <div
            role="note"
            className="mt-6 rounded-2xl border border-sky-300 bg-sky-50 p-4 text-sm leading-7 text-sky-950"
          >
            <strong className="font-extrabold">پرداخت آزمایشی (دمو).</strong> این سفارش با
            درگاه شبیه‌سازی‌شده تأیید شده است؛ پرداخت واقعی انجام نشده و فایل‌های زیر متن
            نمایشی هستند.
          </div>
        ) : null}

        <div className="card mt-6 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">اقلام سفارش</h2>
          <ul className="mt-4 divide-y divide-ink/10">
            {order.items.map((item) => (
              <li
                key={item.productId}
                className="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold">{item.name}</p>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    {formatNumberFa(item.quantity)} × {formatToman(item.unitPriceToman)}
                  </p>
                </div>
                <p className="text-sm font-extrabold">{formatToman(item.lineTotalToman)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-ink/10 pt-4">
            <span className="font-extrabold">جمع کل</span>
            <span className="text-lg font-black">{formatToman(order.totalToman)}</span>
          </div>
        </div>

        <div className="card mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">تحویل فایل</h2>
          {downloadable && downloadUrls.size > 0 ? (
            <>
              <p className="mt-2 text-xs leading-6 text-ink-soft">
                هر لینک امضاشده و کوتاه‌عمر است (حدود{' '}
                {formatNumberFa(Math.round(DOWNLOAD_TOKEN_TTL_SECONDS / 60))} دقیقه). دانلود
                فقط تا زمانی فعال است که وضعیت سفارش در سرور مجاز باشد.
              </p>
              <ul className="mt-4 space-y-2">
                {order.items.map((item) => {
                  const url = downloadUrls.get(item.productId);
                  if (!url) return null;
                  return (
                    <li
                      key={item.productId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sand p-3"
                    >
                      <span className="text-sm font-semibold">{item.name}</span>
                      <a href={url} className="btn btn-secondary btn-sm">
                        دانلود فایل نمایشی
                      </a>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-[11px] leading-6 text-accent">
                توجه: این فایل‌ها محتوای واقعی محصول نیستند و فقط برای آزمون جریان تحویل
                ساخته شده‌اند.
              </p>
            </>
          ) : downloadable ? (
            <p className="mt-2 text-sm leading-7 text-accent">
              تحویل فایل در این محیط پیکربندی نشده است. کلید امضای دانلود باید توسط مالک
              سامانه تنظیم شود.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-7 text-ink-soft">
              پس از تأیید پرداخت سمت سرور، لینک دانلود کوتاه‌عمر در همین صفحه نمایش داده
              می‌شود.
            </p>
          )}
        </div>

        <div className="card mt-4 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">جزئیات سفارش</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-ink-soft">مشتری</dt>
              <dd className="font-semibold">{order.customer.fullName}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-ink-soft">ایمیل</dt>
              <dd dir="ltr" className="font-semibold">
                {maskEmail(order.customer.email)}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-ink-soft">تاریخ ساخت</dt>
              <dd className="font-semibold">{formatDateTimeFa(order.createdAt)}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-ink-soft">وضعیت پرداخت</dt>
              <dd className="font-semibold">
                {order.payment.status === 'none'
                  ? 'بدون پرداخت'
                  : `${PAYMENT_PROVIDER_LABELS[order.payment.providerId] ?? order.payment.providerId}${order.payment.demo ? ' — آزمایشی' : ''}`}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/products" className="btn btn-secondary">
            ادامهٔ خرید
          </Link>
          <Link href="/about" className="btn btn-ghost">
            محدودهٔ این نسخه
          </Link>
        </div>
      </div>
    </div>
  );
}
