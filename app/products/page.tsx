import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import { categories, filterProducts, isCategoryId } from '@/lib/catalog';
import { formatNumberFa } from '@/lib/money';
import { loadActiveCatalog } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'محصولات نمونه',
  description: 'فهرست محصولات نمونهٔ فروشگاه با جست‌وجو و دسته‌بندی.',
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ q?: string | string[]; category?: string | string[] }>;

function readParam(value: string | string[] | undefined, max = 80): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = readParam(params.q);
  const rawCategory = readParam(params.category, 40);
  const category = isCategoryId(rawCategory) ? rawCategory : '';

  const { products: allProducts, available } = await loadActiveCatalog();
  const products = filterProducts(allProducts, { query, category });
  const activeCategory = categories.find((entry) => entry.id === category);

  return (
    <div className="container-page py-12">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-black sm:text-4xl">محصولات نمونه</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          همهٔ محصولات این فهرست نمایشی هستند. جست‌وجو روی نام، توضیح و دسته‌بندی انجام می‌شود
          و قیمت‌ها فقط برای آزمایش جریان خرید هستند.
        </p>
      </header>
      {!available ? (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-950"
        >
          کاتالوگ در دسترس نیست: پایگاه دادهٔ محصولات پیکربندی نشده یا در دسترس نیست. برای
          مشاهدهٔ محصولات، DATABASE_URL را تنظیم کنید و مهاجرت‌ها را اجرا کنید.
        </div>
      ) : null}


      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
        <form action="/products" method="get" role="search" className="flex gap-2">
          <label htmlFor="product-search" className="sr-only">
            جست‌وجوی محصول
          </label>
          <input
            id="product-search"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="نام محصول یا دسته‌بندی…"
            className="field"
            maxLength={80}
          />
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <button type="submit" className="btn btn-primary shrink-0">
            جست‌وجو
          </button>
        </form>

        <div className="flex flex-wrap gap-2" aria-label="فیلتر دسته‌بندی">
          <Link
            href={query ? `/products?q=${encodeURIComponent(query)}` : '/products'}
            aria-current={!category ? 'true' : undefined}
            className={`badge border ${
              !category
                ? 'border-brand bg-brand text-white'
                : 'border-ink/15 bg-white text-ink-soft hover:border-brand'
            }`}
          >
            همه
          </Link>
          {categories.map((entry) => {
            const search = new URLSearchParams();
            if (query) search.set('q', query);
            search.set('category', entry.id);
            return (
              <Link
                key={entry.id}
                href={`/products?${search.toString()}`}
                aria-current={category === entry.id ? 'true' : undefined}
                className={`badge border ${
                  category === entry.id
                    ? 'border-brand bg-brand text-white'
                    : 'border-ink/15 bg-white text-ink-soft hover:border-brand'
                }`}
              >
                {entry.name}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
        <p aria-live="polite">
          {formatNumberFa(products.length)} محصول
          {activeCategory ? ` در «${activeCategory.name}»` : ''}
          {query ? ` برای «${query}»` : ''}
        </p>
        {query || category ? (
          <Link href="/products" className="font-semibold text-brand-dark hover:underline">
            پاک کردن فیلترها
          </Link>
        ) : null}
      </div>

      {products.length > 0 ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="card mt-8 p-10 text-center">
          <p className="text-lg font-extrabold">محصولی پیدا نشد</p>
          <p className="mt-2 text-sm text-ink-soft">
            عبارت دیگری را امتحان کنید یا فیلتر دسته‌بندی را بردارید.
          </p>
          <Link href="/products" className="btn btn-secondary mt-6">
            نمایش همهٔ محصولات
          </Link>
        </div>
      )}
    </div>
  );
}
