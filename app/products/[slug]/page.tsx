import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCart } from '@/components/add-to-cart';
import { PreviewArt } from '@/components/preview-art';
import { ProductCard } from '@/components/product-card';
import { getCategory } from '@/lib/catalog';
import { formatToman } from '@/lib/money';
import { loadActiveCatalog } from '@/lib/orders';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { products, available } = await loadActiveCatalog();
  if (!available) return { title: 'کاتالوگ در دسترس نیست' };
  const product = products.find((entry) => entry.slug === slug);
  if (!product) return { title: 'محصول پیدا نشد' };
  return { title: product.name, description: product.summary, robots: { index: false, follow: false } };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const { products, available } = await loadActiveCatalog();
  if (!available) {
    return (
      <div className="container-page py-16">
        <div
          role="status"
          className="mx-auto max-w-xl rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm leading-7 text-amber-950"
        >
          کاتالوگ در دسترس نیست: پایگاه دادهٔ محصولات پیکربندی نشده یا در دسترس نیست. برای
          مشاهدهٔ محصولات، DATABASE_URL را تنظیم کنید و مهاجرت‌ها را اجرا کنید.
        </div>
      </div>
    );
  }
  const product = products.find((entry) => entry.slug === slug);
  if (!product) notFound();

  const category = getCategory(product.categoryId);
  const related = products
    .filter((entry) => entry.categoryId === product.categoryId && entry.id !== product.id)
    .slice(0, 3);

  return (
    <div className="container-page py-10">
      <nav aria-label="مسیر صفحه" className="text-xs text-ink-soft">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-brand-dark">
              خانه
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/products" className="hover:text-brand-dark">
              محصولات
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/products?category=${category.id}`} className="hover:text-brand-dark">
              {category.name}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-semibold text-ink">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div className="space-y-4">
          <PreviewArt
            preview={product.preview}
            className="aspect-[4/3] w-full rounded-card border border-ink/10"
          />
          <div className="card p-4 text-xs leading-6 text-ink-soft">
            این پیش‌نمایش یک گرافیک جایگزین است. هیچ فایل محصول واقعی، تصویر تجاری یا محتوای
            دارای مجوز در این نسخه ارائه نمی‌شود.
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge bg-brand-soft text-brand-dark">{category.name}</span>
            <span className="badge bg-amber-100 text-amber-900">محصول نمونه</span>
            <span className="badge bg-stone-100 text-stone-700">نسخهٔ {product.version}</span>
          </div>

          <h1 className="mt-4 text-3xl font-black leading-snug sm:text-4xl">{product.name}</h1>
          <p className="mt-3 text-sm leading-7 text-ink-soft">{product.summary}</p>

          <div className="mt-6 flex items-end justify-between gap-4 border-y border-ink/10 py-5">
            <div>
              <p className="text-xs text-ink-soft">قیمت نمایشی</p>
              <p className="mt-1 text-2xl font-black">{formatToman(product.priceToman)}</p>
            </div>
            <span className="badge bg-amber-50 text-amber-900">قیمت واقعی فروش نیست</span>
          </div>

          <div className="mt-6">
            <AddToCart productId={product.id} />
          </div>

          <ul className="mt-6 grid gap-2 text-sm text-ink-soft">
            <li>• تحویل فایل فقط پس از تأیید پرداخت سمت سرور</li>
            <li>• لینک دانلود کوتاه‌عمر و امضاشده؛ بدون مسیر عمومی فایل</li>
            <li>• در این نسخه، دانلود فقط یک فایل متنی نمایشی است</li>
          </ul>

          <section className="mt-8" aria-labelledby="description-heading">
            <h2 id="description-heading" className="text-lg font-extrabold">
              دربارهٔ این محصول
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-8 text-ink-soft">
              {product.description.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </section>

          <section className="mt-8" aria-labelledby="includes-heading">
            <h2 id="includes-heading" className="text-lg font-extrabold">
              این بسته چه چیزهایی دارد؟
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-7 text-ink-soft">
              {product.includes.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden="true" className="text-brand">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8" aria-labelledby="specs-heading">
            <h2 id="specs-heading" className="text-lg font-extrabold">
              مشخصات و مجوز
            </h2>
            <dl className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white/70 text-sm">
              {[
                ['قالب فایل', product.fileFormat],
                ['مجوز', product.license],
                ['نسخه', product.version],
                ['وضعیت', 'نمونهٔ نمایشی — غیرقابل فروش'],
              ].map(([term, value]) => (
                <div key={term} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                  <dt className="font-semibold">{term}</dt>
                  <dd className="text-ink-soft">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-5 text-2xl font-black">
            محصولات مرتبط
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((entry) => (
              <ProductCard key={entry.id} product={entry} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
