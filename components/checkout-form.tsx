'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useCart } from '@/components/cart-provider';
import { priceCart } from '@/lib/cart';
import { formatNumberFa, formatToman } from '@/lib/money';
import type { PublicProduct } from '@/lib/types';

const PENDING_ORDER_KEY = 'dps_pending_order_v1';

export function CheckoutForm({
  products,
  demoMode,
}: {
  products: PublicProduct[];
  demoMode: boolean;
}) {
  const router = useRouter();
  const { lines, ready, count } = useCart();
  const priced = useMemo(() => priceCart(lines, products), [lines, products]);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (priced.lines.length === 0) {
      setError('سبد خرید خالی است.');
      return;
    }

    const formElement = event.currentTarget;
    const acknowledge = formElement.elements.namedItem('acknowledgeDemo');
    if (demoMode && !(acknowledge instanceof HTMLInputElement && acknowledge.checked)) {
      setError('برای ادامه، نمایشی بودن پرداخت را تأیید کنید.');
      return;
    }

    const form = new FormData(formElement);
    const payload = {
      items: priced.lines.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
      })),
      customer: {
        fullName: String(form.get('fullName') ?? ''),
        email: String(form.get('email') ?? ''),
        phone: String(form.get('phone') ?? ''),
        note: String(form.get('note') ?? ''),
      },
      acknowledgeDemo: demoMode,
    };

    setPending(true);
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            orderNumber?: string;
            accessToken?: string;
            paymentUrl?: string;
            error?: { message?: string };
          }
        | null;

      if (!response.ok || !data?.orderNumber || !data.accessToken || !data.paymentUrl) {
        setError(data?.error?.message ?? 'ساخت سفارش ناموفق بود. دوباره تلاش کنید.');
        return;
      }

      window.sessionStorage.setItem(
        PENDING_ORDER_KEY,
        JSON.stringify({
          orderNumber: data.orderNumber,
          accessToken: data.accessToken,
        }),
      );
      if (/^https:\\/\\//i.test(data.paymentUrl)) {\n        window.location.assign(data.paymentUrl);\n      } else {\n        router.push(data.paymentUrl);\n      }
    } catch {
      setError('ارتباط با سرور برقرار نشد. اتصال خود را بررسی کنید.');
    } finally {
      setPending(false);
    }
  }

  if (!ready) {
    return (
      <p className="mt-8 rounded-2xl border border-ink/10 bg-white/70 p-6 text-sm text-ink-soft">
        در حال بارگذاری سبد خرید…
      </p>
    );
  }

  if (priced.lines.length === 0) {
    return (
      <div className="card mt-8 p-10 text-center">
        <p className="text-lg font-extrabold">برای تکمیل سفارش، ابتدا محصولی به سبد اضافه کنید</p>
        <Link href="/products" className="btn btn-primary mt-6">
          دیدن محصولات
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-6" aria-labelledby="customer-heading">
        <h2 id="customer-heading" className="text-lg font-extrabold">
          اطلاعات تحویل
        </h2>
        <p className="mt-1 text-xs leading-6 text-ink-soft">
          این اطلاعات فقط برای ساخت سفارش آزمایشی استفاده می‌شود و در نسخهٔ فعلی سرویس ایمیل
          فعال نیست.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="fullName">
              نام و نام خانوادگی <span className="text-accent">*</span>
            </label>
            <input
              id="fullName"
              name="fullName"
              className="field"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
            />
          </div>
          <div>
            <label className="label" htmlFor="email">
              ایمیل <span className="text-accent">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              dir="ltr"
              className="field text-left"
              autoComplete="email"
              required
              maxLength={120}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              موبایل (اختیاری)
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              dir="ltr"
              className="field text-left"
              autoComplete="tel"
              inputMode="numeric"
              pattern="09[0-9]{9}"
              maxLength={11}
              placeholder="09xxxxxxxxx"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="note">
              یادداشت سفارش (اختیاری)
            </label>
            <textarea id="note" name="note" className="field min-h-24" maxLength={500} />
          </div>
        </div>

        {demoMode ? (
          <div className="mt-5 rounded-2xl border border-sky-300 bg-sky-50 p-4">
            <label className="flex items-start gap-3 text-sm leading-6 text-sky-950">
              <input type="checkbox" name="acknowledgeDemo" className="mt-1 h-4 w-4 accent-sky-700" />
              <span>
                می‌دانم این یک پرداخت آزمایشی است؛ هیچ پول واقعی جابه‌جا نمی‌شود و فایل تحویلی
                نمایشی است.
              </span>
            </label>
          </div>
        ) : null}

        <div role="alert" aria-live="assertive" className="mt-4 min-h-5 text-sm font-semibold text-accent">
          {error}
        </div>

        <button type="submit" className="btn btn-primary mt-2 w-full sm:w-auto" disabled={pending}>
          {pending ? 'در حال ساخت سفارش…' : demoMode ? 'ادامهٔ پرداخت آزمایشی' : 'ادامهٔ پرداخت'}
        </button>
        <p className="mt-3 text-[11px] leading-6 text-ink-soft">
          با ادامه، مبلغ از کاتالوگ سرور محاسبه می‌شود. تا زمان تأیید سمت سرور، سفارش
          «پرداخت‌نشده» می‌ماند و لینک دانلود ساخته نمی‌شود.
        </p>
      </form>

      <aside className="card p-5 lg:sticky lg:top-24" aria-labelledby="checkout-summary-heading">
        <h2 id="checkout-summary-heading" className="text-lg font-extrabold">
          خلاصهٔ سفارش
        </h2>
        <ul className="mt-4 space-y-3 text-sm">
          {priced.lines.map((line) => (
            <li key={line.productId} className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{line.name}</span>
                <span className="text-[11px] text-ink-soft">
                  {formatNumberFa(line.quantity)} × {formatToman(line.unitPriceToman)}
                </span>
              </span>
              <span className="shrink-0 font-bold">{formatToman(line.lineTotalToman)}</span>
            </li>
          ))}
        </ul>
        {priced.unavailableProductIds.length > 0 ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-[11px] leading-6 text-amber-950">
            {formatNumberFa(priced.unavailableProductIds.length)} محصول ناموجود از این سفارش
            حذف شده است. برای بررسی، به سبد خرید برگردید.
          </p>
        ) : null}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink/10 pt-4">
          <span className="font-extrabold">جمع ({formatNumberFa(count)} قلم)</span>
          <span className="text-lg font-black">{formatToman(priced.subtotalToman)}</span>
        </div>
        <p className="mt-4 rounded-xl bg-sand p-3 text-[11px] leading-6 text-ink-soft">
          پرداخت واقعی در این نسخه غیرفعال است. در حالت دمو، تنها یک تأیید آزمایشی ثبت می‌شود.
        </p>
      </aside>
    </div>
  );
}
