import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-page py-20">
      <div className="card mx-auto max-w-xl p-8 text-center">
        <p className="text-sm font-bold text-brand-dark">خطای ۴۰۴</p>
        <h1 className="mt-2 text-2xl font-black">این صفحه پیدا نشد</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          ممکن است نشانی اشتباه باشد یا محصول در این نسخه در دسترس نباشد.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/products" className="btn btn-primary">
            فهرست محصولات
          </Link>
          <Link href="/" className="btn btn-secondary">
            صفحهٔ اصلی
          </Link>
        </div>
      </div>
    </div>
  );
}
