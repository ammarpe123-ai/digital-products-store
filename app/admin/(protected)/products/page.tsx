import type { Metadata } from 'next';
import { updateProductAction } from '@/app/admin/(protected)/actions';
import { SubmitButton } from '@/components/submit-button';
import { getCategory } from '@/lib/catalog';
import { formatNumberFa } from '@/lib/money';
import { getCatalogProducts } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'مدیریت محصولات',
  robots: { index: false, follow: false },
};

const notices: Record<string, { text: string; ok: boolean }> = {
  ok: { text: 'تغییرات محصول ذخیره شد.', ok: true },
  invalid: { text: 'درخواست نامعتبر بود؛ قیمت باید عدد صحیح نامنفی باشد.', ok: false },
  error: { text: 'ذخیرهٔ تغییرات ناموفق بود.', ok: false },
};

type PageProps = { searchParams: Promise<{ notice?: string | string[] }> };

export default async function AdminProductsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const noticeKey = typeof params.notice === 'string' ? params.notice : '';
  const notice = notices[noticeKey];
  const products = await getCatalogProducts();

  return (
    <div>
      <h1 className="text-2xl font-black">محصولات</h1>
      <p className="mt-2 text-sm leading-7 text-ink-soft">
        کاتالوگ این نسخه از محصولات نمونهٔ ثابت ساخته می‌شود. مدیر می‌تواند قیمت نمایشی و
        نمایش‌داده‌شدن محصول را تغییر دهد؛ افزودن محصول جدید یا فایل واقعی در این مرحله
        پشتیبانی نمی‌شود.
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

      <ul className="mt-6 space-y-4">
        {products.map((product) => (
          <li key={product.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold">{product.name}</p>
                <p className="mt-1 text-[11px] text-ink-soft">
                  {getCategory(product.categoryId).name} · <span dir="ltr">{product.slug}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="badge bg-amber-100 text-amber-900">نمونه</span>
                <span
                  className={`badge ${
                    product.active ? 'bg-emerald-100 text-emerald-900' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {product.active ? 'نمایش در فروشگاه' : 'پنهان'}
                </span>
              </div>
            </div>

            <form action={updateProductAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <input type="hidden" name="productId" value={product.id} />
              <div>
                <label className="label" htmlFor={`price-${product.id}`}>
                  قیمت نمایشی (تومان)
                </label>
                <input
                  id={`price-${product.id}`}
                  name="priceToman"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1_000_000_000}
                  step={1}
                  defaultValue={product.priceToman}
                  className="field"
                  required
                />
                <p className="mt-1 text-[10px] text-ink-soft">
                  قیمت فعلی: {formatNumberFa(product.priceToman)} تومان
                </p>
              </div>
              <label className="flex items-center gap-2 rounded-2xl border border-ink/15 bg-white px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={product.active}
                  className="h-4 w-4 accent-brand"
                />
                نمایش در فروشگاه
              </label>
              <SubmitButton className="btn btn-primary" pendingLabel="در حال ذخیره…">
                ذخیره
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>

      <p className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-6 text-amber-950">
        هر تغییر در فایل دادهٔ محلی ثبت و در گزارش رویدادهای مدیریت نگه‌داری می‌شود. این
        ذخیره‌سازی برای تولید مناسب نیست.
      </p>
    </div>
  );
}
