import type { Metadata } from 'next';
import Link from 'next/link';
import { DatabaseUnavailableNotice } from '@/components/database-unavailable-notice';
import { StatusBadge } from '@/components/status-badge';
import { getConfig } from '@/lib/config';
import { formatDateTimeFa } from '@/lib/labels';
import { formatNumberFa, formatToman } from '@/lib/money';
import { getCatalogProducts, listOrders, summarizeOrders } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'داشبورد مدیریت',
  robots: { index: false, follow: false },
};

export default async function AdminDashboardPage() {
  const config = getConfig();
  if (!config.database.configured) {
    return (
      <div>
        <h1 className="text-2xl font-black">داشبورد</h1>
        <div className="mt-6">
          <DatabaseUnavailableNotice />
        </div>
      </div>
    );
  }
  const orders = await listOrders();
  const products = await getCatalogProducts();
  const summary = summarizeOrders(orders);
  const recent = orders.slice(0, 5);

  const cards = [
    { label: 'کل سفارش‌ها', value: formatNumberFa(summary.totalOrders) },
    { label: 'در انتظار پرداخت', value: formatNumberFa(summary.awaitingPayment) },
    { label: 'پرداخت آزمایشی', value: formatNumberFa(summary.demoPaid) },
    { label: 'تحویل‌شده', value: formatNumberFa(summary.fulfilled) },
  ];

  return (
    <div>
      <h1 className="text-2xl font-black">داشبورد</h1>
      <p className="mt-2 text-sm leading-7 text-ink-soft">
        این پنل فقط وضعیت واقعی داده‌های همین نمونه را نشان می‌دهد. هیچ پرداخت واقعی در
        سامانه ثبت نشده و امکان علامت‌گذاری دستی پرداخت وجود ندارد.
      </p>

      {config.warnings.length > 0 ? (
        <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-6 text-amber-950">
          <p className="font-bold">هشدارهای پیکربندی</p>
          <ul className="mt-2 list-disc pr-5">
            {config.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card p-5">
            <p className="text-xs text-ink-soft">{card.label}</p>
            <p className="mt-2 text-2xl font-black">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="card p-5">
          <p className="text-xs text-ink-soft">جمع سفارش‌های پرداخت آزمایشی</p>
          <p className="mt-2 text-xl font-black">{formatToman(summary.totalDemoToman)}</p>
          <p className="mt-1 text-[11px] text-accent">مبلغ نمایشی — درآمد واقعی نیست</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-ink-soft">محصولات کاتالوگ</p>
          <p className="mt-2 text-xl font-black">
            {formatNumberFa(products.filter((product) => product.active).length)} فعال از{' '}
            {formatNumberFa(products.length)}
          </p>
          <p className="mt-1 text-[11px] text-ink-soft">همه نمونه؛ امکان افزودن محصول جدید نیست</p>
        </div>
      </div>

      <section className="mt-8" aria-labelledby="recent-orders-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-orders-heading" className="text-lg font-extrabold">
            آخرین سفارش‌ها
          </h2>
          <Link href="/admin/orders" className="text-sm font-semibold text-brand-dark hover:underline">
            همهٔ سفارش‌ها
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="card p-6 text-sm text-ink-soft">هنوز سفارشی ثبت نشده است.</div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-right text-sm">
              <thead className="bg-sand text-xs text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">شماره</th>
                  <th scope="col" className="px-4 py-3 font-semibold">مشتری</th>
                  <th scope="col" className="px-4 py-3 font-semibold">مبلغ</th>
                  <th scope="col" className="px-4 py-3 font-semibold">وضعیت</th>
                  <th scope="col" className="px-4 py-3 font-semibold">تاریخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {recent.map((order) => (
                  <tr key={order.orderNumber}>
                    <td dir="ltr" className="px-4 py-3 text-right font-mono text-xs">{order.orderNumber}</td>
                    <td className="px-4 py-3">{order.customer.fullName}</td>
                    <td className="px-4 py-3">{formatToman(order.totalToman)}</td>
                    <td className="px-4 py-3"><StatusBadge status={order.status} /></td>
                    <td className="px-4 py-3 text-xs text-ink-soft">{formatDateTimeFa(order.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-8 rounded-2xl border border-sky-300 bg-sky-50 p-4 text-xs leading-6 text-sky-950">
        <p className="font-bold">محدودیت‌های شناخته‌شدهٔ این نسخه</p>
        <ul className="mt-2 list-disc space-y-1 pr-5">
          <li>ذخیره‌سازی JSON فقط برای تک‌نمونه و توسعه مناسب است.</li>
          <li>درخواست‌های هم‌زمان بین چند نمونه هماهنگ نمی‌شوند.</li>
          <li>ارسال ایمیل، استرداد وجه و تاریخچهٔ مشتری پیاده‌سازی نشده است.</li>
          <li>پرداخت واقعی باید پیش از هر فروش با درگاه مجاز تأیید شود.</li>
        </ul>
      </div>
    </div>
  );
}
