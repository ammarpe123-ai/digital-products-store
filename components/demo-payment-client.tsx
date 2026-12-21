'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCart } from '@/components/cart-provider';
import { formatToman } from '@/lib/money';
import type { OrderStatus } from '@/lib/types';

const PENDING_ORDER_KEY = 'dps_pending_order_v1';

interface PendingOrder {
  orderNumber: string;
  accessToken: string;
}

interface OrderSummary {
  orderNumber: string;
  status: OrderStatus;
  demo: boolean;
  items: { productId: string; name: string; quantity: number; lineTotalToman: number }[];
  totalToman: number;
}

export function DemoPaymentClient({ orderNumber }: { orderNumber: string }) {
  const router = useRouter();
  const { clear } = useCart();
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      let stored: PendingOrder | null = null;
      try {
        stored = JSON.parse(
          window.sessionStorage.getItem(PENDING_ORDER_KEY) ?? 'null',
        ) as PendingOrder | null;
      } catch {
        stored = null;
      }

      if (!stored || stored.orderNumber !== orderNumber || !stored.accessToken) {
        if (active) {
          setError('اطلاعات این سفارش در مرورگر پیدا نشد. از سبد خرید دوباره شروع کنید.');
          setLoading(false);
        }
        return;
      }
      setPendingOrder(stored);

      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, {
          headers: { 'x-order-token': stored.accessToken },
          cache: 'no-store',
        });
        const data = (await response.json().catch(() => null)) as
          | (OrderSummary & { error?: { message?: string } })
          | null;
        if (!active) return;
        if (!response.ok || !data) {
          setError(data?.error?.message ?? 'خواندن اطلاعات سفارش ناموفق بود.');
          setLoading(false);
          return;
        }
        setSummary(data);
        setLoading(false);
      } catch {
        if (active) {
          setError('ارتباط با سرور برقرار نشد.');
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [orderNumber]);

  async function completeDemoPayment() {
    if (!pendingOrder) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/payment/mock/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(pendingOrder),
      });
      const data = (await response.json().catch(() => null)) as
        | { redirectUrl?: string; error?: { message?: string } }
        | null;
      if (!response.ok || !data?.redirectUrl) {
        setError(data?.error?.message ?? 'تأیید پرداخت آزمایشی ناموفق بود.');
        return;
      }
      window.sessionStorage.removeItem(PENDING_ORDER_KEY);
      clear();
      router.push(data.redirectUrl);
      router.refresh();
    } catch {
      setError('ارتباط با سرور برقرار نشد.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container-page py-12">
      <div className="mx-auto max-w-2xl">
        <div
          role="note"
          className="rounded-2xl border-2 border-dashed border-sky-400 bg-sky-50 p-5 text-sky-950"
        >
          <p className="text-sm font-black">درگاه آزمایشی — پرداخت واقعی نیست</p>
          <p className="mt-2 text-xs leading-6">
            این صفحه بخشی از محیط توسعه است. با کلیک روی دکمهٔ زیر هیچ تراکنش بانکی انجام
            نمی‌شود، هیچ پولی جابه‌جا نمی‌شود و فقط وضعیت سفارش به «پرداخت آزمایشی» تغییر
            می‌کند. فایل تحویلی نیز یک متن نمایشی است.
          </p>
        </div>

        <div className="card mt-5 p-6">
          <p className="text-xs text-ink-soft">شمارهٔ سفارش</p>
          <p dir="ltr" className="mt-1 text-right text-lg font-black tracking-wide">
            {orderNumber}
          </p>

          {loading ? <p className="mt-6 text-sm text-ink-soft">در حال خواندن سفارش…</p> : null}

          {summary ? (
            <div className="mt-6">
              <h1 className="text-xl font-extrabold">تأیید پرداخت آزمایشی</h1>
              <ul className="mt-4 space-y-2 text-sm">
                {summary.items.map((item) => (
                  <li key={item.productId} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{item.name}</span>
                    <span className="shrink-0 font-semibold">{formatToman(item.lineTotalToman)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-ink/10 pt-4">
                <span className="font-extrabold">مبلغ نمایشی</span>
                <span className="text-lg font-black">{formatToman(summary.totalToman)}</span>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={completeDemoPayment}
                  className="btn btn-primary"
                  disabled={submitting || !pendingOrder}
                >
                  {submitting ? 'در حال ثبت…' : 'شبیه‌سازی پرداخت موفق'}
                </button>
                <Link href="/cart" className="btn btn-secondary">
                  انصراف و بازگشت به سبد
                </Link>
              </div>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-accent"
            >
              {error}
              <div className="mt-3">
                <Link href="/cart" className="underline">
                  بازگشت به سبد خرید
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        <p className="mt-4 text-center text-[11px] leading-6 text-ink-soft">
          در محیط تولید، این مسیر به‌صورت خودکار غیرفعال است و فقط درگاه واقعی تأییدشده
          می‌تواند سفارش را پرداخت‌شده کند.
        </p>
      </div>
    </div>
  );
}
