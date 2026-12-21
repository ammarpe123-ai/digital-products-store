import Link from 'next/link';
import { PreviewArt } from '@/components/preview-art';
import { getCategory } from '@/lib/catalog';
import { formatToman } from '@/lib/money';
import type { PublicProduct } from '@/lib/types';

export function ProductCard({ product }: { product: PublicProduct }) {
  const category = getCategory(product.categoryId);

  return (
    <article className="card group flex flex-col overflow-hidden">
      <Link
        href={`/products/${product.slug}`}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        tabIndex={-1}
        aria-hidden="true"
      >
        <PreviewArt preview={product.preview} className="aspect-[4/3] w-full" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="badge bg-brand-soft text-brand-dark">{category.name}</span>
          <span className="badge bg-amber-100 text-amber-900">محصول نمونه</span>
        </div>
        <h3 className="text-base font-extrabold leading-7">
          <Link
            href={`/products/${product.slug}`}
            className="hover:text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          >
            {product.name}
          </Link>
        </h3>
        <p className="line-clamp-3 text-sm leading-6 text-ink-soft">{product.summary}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className="text-sm font-extrabold">{formatToman(product.priceToman)}</span>
          <Link href={`/products/${product.slug}`} className="btn btn-secondary btn-sm">
            مشاهدهٔ جزئیات
          </Link>
        </div>
      </div>
    </article>
  );
}
