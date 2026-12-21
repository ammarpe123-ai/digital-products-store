import Link from 'next/link';
import { PreviewArt } from '@/components/preview-art';
import { ProductCard } from '@/components/product-card';
import { categories } from '@/lib/catalog';
import { formatNumberFa } from '@/lib/money';
import { loadActiveCatalog } from '@/lib/orders';
import type { ProductPreview } from '@/lib/types';

export const dynamic = 'force-dynamic';

const fallbackPreview: ProductPreview = {
  from: '#0f766e',
  to: '#0b3b36',
  motif: 'grid',
  label: 'پیش‌نمایش جایگزین',
};

const steps = [
  {
    title: 'محصول را انتخاب کنید',
    body: 'صفحهٔ هر محصول شامل توضیح شفاف، فهرست اقلام و محدودیت‌های نسخهٔ نمایشی است.',
  },
  {
    title: 'سبد خرید را بررسی کنید',
    body: 'قیمت‌ها در سرور دوباره محاسبه می‌شوند؛ قیمت ارسالی از مرورگر مبنای سفارش نیست.',
  },
  {
    title: 'مرز پرداخت را ببینید',
    body: 'تا زمان پیکربندی درگاه واقعی، تکمیل سفارش غیرفعال است. در حالت دمو، پرداخت آزمایشی و فایل نمایشی ارائه می‌شود.',
  },
];

export default async function HomePage() {
  const { products, available } = await loadActiveCatalog();
  const featured = products.slice(0, 3);
  const heroPreview = products[0]?.preview ?? fallbackPreview;

  return (
    <>
      {!available ? (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-950"
        >
          کاتالوگ در دسترس نیست: پایگاه دادهٔ محصولات پیکربندی نشده یا در دسترس نیست. برای
          مشاهدهٔ محصولات، DATABASE_URL را تنظیم کنید و مهاجرت‌ها را اجرا کنید.
        </div>
      ) : null}
      <section className="container-page grid gap-10 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14">
        <div>
          <span className="badge border border-brand/20 bg-white text-brand-dark">
            مرحلهٔ اول · پایهٔ قابل اجرا و آزمون
          </span>
          <h1 className="mt-5 text-4xl font-black leading-[1.3] sm:text-5xl">
            فروشگاه محصولات دیجیتال، با
            <span className="text-brand"> شفافیت کامل</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-ink-soft">
            این پروژه پایهٔ یک فروشگاه فارسی و راست‌به‌چپ است: فهرست محصول، جست‌وجو، سبد خرید
            و مرز مشخص سفارش. محصولات نمونه‌اند و هیچ پرداخت واقعی یا فایل تجاری در آن وجود
            ندارد.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/products" className="btn btn-primary">
              دیدن محصولات نمونه
            </Link>
            <Link href="/about" className="btn btn-secondary">
              محدودهٔ این نسخه
            </Link>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3">
            {[
              [formatNumberFa(products.length), 'محصول نمونه'],
              [formatNumberFa(0), 'پرداخت واقعی'],
              ['RTL', 'فارسی و موبایل‌محور'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl border border-ink/10 bg-white/70 p-3 text-center">
                <dt className="text-xl font-black text-brand-dark">{value}</dt>
                <dd className="mt-1 text-[11px] text-ink-soft">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="card overflow-hidden p-3">
            <PreviewArt preview={heroPreview} className="aspect-[4/3] rounded-2xl" />
            <div className="flex items-start justify-between gap-4 p-4">
              <div>
                <p className="text-xs text-ink-soft">پیش‌نمایش محصول</p>
                <p className="mt-1 font-extrabold">نمونهٔ گرافیکی جایگزین</p>
              </div>
              <span className="badge bg-amber-100 text-amber-900">بدون فایل واقعی</span>
            </div>
          </div>
          <div className="absolute -bottom-6 -left-3 hidden rounded-2xl border border-ink/10 bg-white p-4 shadow-lg sm:block">
            <p className="text-[11px] text-ink-soft">وضعیت پرداخت</p>
            <p className="mt-1 text-sm font-bold text-accent">پیکربندی نشده</p>
          </div>
        </div>
      </section>

      <section className="container-page pb-16" aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="text-2xl font-black">
          دسته‌بندی‌ها
        </h2>
        <p className="mb-6 mt-2 text-sm text-ink-soft">ساختار دسته‌بندی برای مرحلهٔ بعد آماده است.</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => {
            const count = products.filter((product) => product.categoryId === category.id).length;
            return (
              <li key={category.id}>
                <Link
                  href={`/products?category=${category.id}`}
                  className="card flex h-full flex-col gap-2 p-5 transition-colors hover:border-brand/40"
                >
                  <span className="text-sm font-extrabold">{category.name}</span>
                  <span className="text-xs leading-6 text-ink-soft">{category.description}</span>
                  <span className="mt-auto text-[11px] font-medium text-brand-dark">
                    {formatNumberFa(count)} محصول نمونه
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="container-page pb-16" aria-labelledby="featured-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="featured-heading" className="text-2xl font-black">
              محصولات نمونه
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              همه با برچسب نمایشی، توضیح اصیل و بدون ادعای کالای واقعی.
            </p>
          </div>
          <Link href="/products" className="btn btn-ghost btn-sm">
            همهٔ محصولات ←
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="container-page pb-16" aria-labelledby="steps-heading">
        <div className="rounded-card border border-ink/10 bg-white/70 p-6 sm:p-10">
          <h2 id="steps-heading" className="text-2xl font-black">
            مسیر خرید در این نسخه
          </h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl bg-sand/70 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-black text-white">
                  {formatNumberFa(index + 1)}
                </span>
                <h3 className="mt-4 font-extrabold">{step.title}</h3>
                <p className="mt-2 text-sm leading-7 text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page pb-4">
        <div className="rounded-card border border-amber-300/60 bg-amber-50 p-6 sm:p-8">
          <h2 className="text-lg font-extrabold text-amber-950">آنچه در این نسخه نیست</h2>
          <ul className="mt-4 grid gap-2 text-sm leading-7 text-amber-950/80 sm:grid-cols-2">
            <li>• پرداخت واقعی و تأیید تراکنش بانکی</li>
            <li>• فایل محصول واقعی یا لینک دائمی دانلود</li>
            <li>• حساب کاربری و تاریخچهٔ سفارش مشتری</li>
            <li>• ایمیل خودکار، پشتیبانی و استرداد وجه</li>
          </ul>
          <p className="mt-4 text-xs leading-6 text-amber-950/70">
            این محدودیت‌ها در <Link href="/about" className="underline">صفحهٔ شفافیت</Link> و
            مستندات پروژه فهرست شده‌اند.
          </p>
        </div>
      </section>
    </>
  );
}
