'use client';

import Link from 'next/link';
import { useCart } from '@/components/cart-provider';
import { PreviewArt } from '@/components/preview-art';
import { priceCart } from '@/lib/cart';
import { formatNumberFa, formatToman } from '@/lib/money';
import type { PublicProduct } from '@/lib/types';

export function CartView({ products }: { products: PublicProduct[] }) {
  const { lines, ready, update, remove, clear } = useCart();
  const priced = priceCart(lines, products);

  if (!ready) {
    return (
      <p className="mt-10 rounded-2xl border border-ink/10 bg-white/70 p-6 text-sm text-ink-soft">
        در حال بارگذاری سبد خرید…
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="card mt-8 p-10 text-center">
        <p className="text-lg font-extrabold">سبد خرید خالی است</p>
        <p className="mt-2 text-sm text-ink-soft">
          از فهرست محصولات نمونه یکی را انتخاب کنید تا جریان سبد را ببینید.
        </p>
        <Link href="/products" className="btn btn-primary mt-6">
          دیدن محصولات
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <section aria-labelledby="cart-items-heading">
        <h2 id="cart-items-heading" className="sr-only">
          اقلام سبد خرید
        </h2>
        <ul className="space-y-3">
          {priced.lines.map((line) => {
            const product = products.find((entry) => entry.id === line.productId);
            return (
              <li key={line.productId} className="card flex gap-4 p-3 sm:p-4">
                {product ? (
                  <PreviewArt
                    preview={product.preview}
                    className="h-24 w-24 shrink-0 rounded-xl sm:h-28 sm:w-32"
                  />
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/products/${line.slug}`}
                        className="block truncate text-sm font-extrabold hover:text-brand-dark"
                      >
                        {line.name}
                      </Link>
                      <p className="mt-1 text-xs text-ink-soft">{formatToman(line.unitPriceToman)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(line.productId)}
                      className="rounded-full px-2 py-1 text-xs font-semibold text-accent hover:bg-amber-50"
                      aria-label={`حذف ${line.name} از سبد`}
                    >
                      حذف
                    </button>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2" role="group" aria-label={`تعداد ${line.name}`}>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 bg-white text-lg leading-none hover:border-brand"
                        onClick={() => update(line.productId, line.quantity - 1)}
                        aria-label="کاهش تعداد"
                      >
                        −
                      </button>
                      <span className="min-w-8 text-center text-sm font-bold" aria-live="polite">
                        {formatNumberFa(line.quantity)}
                      </span>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 bg-white text-lg leading-none hover:border-brand disabled:opacity-40"
                        onClick={() => update(line.productId, line.quantity + 1)}
                        disabled={line.quantity >= 10}
                        aria-label="افزایش تعداد"
                      >
                        +
                      </button>
                    </div>
                    <p className="text-sm font-extrabold">{formatToman(line.lineTotalToman)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {priced.unavailableProductIds.length > 0 ? (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            {formatNumberFa(priced.unavailableProductIds.length)} محصول از سبد در حال حاضر در
            دسترس نیست و در جمع سفارش محاسبه نشده است.
            <button
              type="button"
              onClick={() => priced.unavailableProductIds.forEach((productId) => remove(productId))}
              className="mr-2 font-bold underline"
            >
              حذف موارد ناموجود
            </button>
          </div>
        ) : null}

        <button
          type="button"
          onClick={clear}
          className="mt-4 text-xs font-semibold text-ink-soft hover:text-accent"
        >
          خالی کردن سبد
        </button>
      </section>

      <aside className="card p-5 lg:sticky lg:top-24" aria-labelledby="cart-summary-heading">
        <h2 id="cart-summary-heading" className="text-lg font-extrabold">
          جمع سبد
        </h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-soft">تعداد اقلام</dt>
            <dd className="font-semibold">{formatNumberFa(priced.count)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-soft">جمع جزء</dt>
            <dd className="font-semibold">{formatToman(priced.subtotalToman)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-ink/10 pt-3">
            <dt className="font-extrabold">مبلغ قابل پرداخت</dt>
            <dd className="text-lg font-black">{formatToman(priced.subtotalToman)}</dd>
          </div>
        </dl>

        <p className="mt-4 rounded-xl bg-sand p-3 text-[11px] leading-6 text-ink-soft">
          مبلغ نهایی هنگام ساخت سفارش در سرور دوباره محاسبه می‌شود. ارسال فیزیکی وجود ندارد.
        </p>

        <Link
          href="/checkout"
          aria-disabled={priced.lines.length === 0}
          className={`btn btn-primary mt-5 w-full ${
            priced.lines.length === 0 ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          ادامهٔ سفارش
        </Link>
        <Link href="/products" className="btn btn-ghost btn-sm mt-2 w-full">
          افزودن محصول دیگر
        </Link>
      </aside>
    </div>
  );
}
