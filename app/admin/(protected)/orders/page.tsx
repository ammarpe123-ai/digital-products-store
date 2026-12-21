import type { Metadata } from 'next';
import { updateOrderStatusAction } from '@/app/admin/(protected)/actions';
import { DatabaseUnavailableNotice } from '@/components/database-unavailable-notice';
import { StatusBadge } from '@/components/status-badge';
import { SubmitButton } from '@/components/submit-button';
import { formatDateTimeFa } from '@/lib/labels';
import { formatNumberFa, formatToman } from '@/lib/money';
import { getConfig } from '@/lib/config';
import { listOrders } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'مدیریت سفارش‌ها',
  robots: { index: false, follow: false },
};

const notices: Record<string, { text: string; ok: boolean }> = {
  ok: { text: 'تغییر وضعیت با موفقیت ثبت شد.', ok: true },
  invalid_state: { text: 'این تغییر برای وضعیت فعلی سفارش مجاز نیست.', ok: false },
  order_not_found: { text: 'سفارش پیدا نشد.', ok: false },
  invalid: { text: 'درخواست نامعتبر بود.', ok: false },
  error: { text: 'عملیات ناموفق بود.', ok: false },
};

type PageProps = { searchParams: Promise<{ notice?: string | string[] }> };

export default async function AdminOrdersPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const noticeKey = typeof params.notice === 'string' ? params.notice : '';
  const notice = notices[noticeKey];
  const config = getConfig();
  if (!config.database.configured) {
    return (
      <div>
        <h1 className="text-2xl font-black">سفارش‌ها</h1>
        <div className="mt-6">
          <DatabaseUnavailableNotice />
        </div>
      </div>
    );
  }
  const orders = await listOrders();

  return (
    <div>
      <h1 className="text-2xl font-black">سفارش‌ها</h1>
      <p className="mt-2 text-sm leading-7 text-ink-soft">
        فقط دو عملیات مجاز است: علامت‌گذاری سفارش پرداخت‌شده به‌عنوان تحویل‌شده و لغو سفارش
        در انتظار پرداخت. تغییر دستی وضعیت به «پرداخت‌شده» وجود ندارد.
      </p>

      {notice ? (
        <div
          role="status"
          className={`mt-4 rounded-2xl border p-4 text-sm font-semibold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {orders.length === 0 ? (
        <div className="card mt-6 p-8 text-sm text-ink-soft">هنوز سفارشی ثبت نشده است.</div>
      ) : (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[900px] text-right text-sm">
            <caption className="sr-only">فهرست سفارش‌ها</caption>
            <thead className="bg-sand text-xs text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">شماره</th>
                <th scope="col" className="px-4 py-3 font-semibold">مشتری</th>
                <th scope="col" className="px-4 py-3 font-semibold">اقلام</th>
                <th scope="col" className="px-4 py-3 font-semibold">مبلغ</th>
                <th scope="col" className="px-4 py-3 font-semibold">وضعیت</th>
                <th scope="col" className="px-4 py-3 font-semibold">تاریخ</th>
                <th scope="col" className="px-4 py-3 font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {orders.map((order) => {
                const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
                const canFulfill = order.status === 'paid' || order.status === 'demo_paid';
                const canCancel = order.status === 'awaiting_payment';

                return (
                  <tr key={order.orderNumber} className="align-top">
                    <td dir="ltr" className="px-4 py-3 text-right font-mono text-xs">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-semibold">{order.customer.fullName}</span>
                      <span dir="ltr" className="mt-1 block text-right text-[11px] text-ink-soft">
                        {order.customer.email}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">{formatNumberFa(itemCount)}</td>
                    <td className="px-4 py-3 font-semibold">{formatToman(order.totalToman)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                      {order.payment.demo ? (
                        <span className="mt-1 block text-[10px] text-accent">دمو</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-ink-soft">
                      {formatDateTimeFa(order.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {canFulfill ? (
                          <form action={updateOrderStatusAction}>
                            <input type="hidden" name="orderNumber" value={order.orderNumber} />
                            <input type="hidden" name="action" value="fulfill" />
                            <SubmitButton
                              className="btn btn-secondary btn-sm"
                              pendingLabel="در حال ثبت…"
                            >
                              تحویل‌شده
                            </SubmitButton>
                          </form>
                        ) : null}
                        {canCancel ? (
                          <form action={updateOrderStatusAction}>
                            <input type="hidden" name="orderNumber" value={order.orderNumber} />
                            <input type="hidden" name="action" value="cancel" />
                            <SubmitButton
                              className="btn btn-ghost btn-sm"
                              pendingLabel="در حال ثبت…"
                            >
                              لغو
                            </SubmitButton>
                          </form>
                        ) : null}
                        {!canFulfill && !canCancel ? (
                          <span className="text-xs text-ink-soft">بدون عملیات</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
