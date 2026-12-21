import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-ink/10 bg-white/60">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-sm font-black text-white"
            >
              ف
            </span>
            <span className="font-extrabold">فایل‌خانه</span>
          </div>
          <p className="text-sm leading-7 text-ink-soft">
            مرحلهٔ اول یک فروشگاه محصولات دیجیتال فارسی. همهٔ محصولات نمونه هستند و پرداخت
            واقعی در این نسخه فعال نیست.
          </p>
        </div>

        <nav aria-label="پیوندهای فروشگاه" className="space-y-2 text-sm">
          <h2 className="mb-3 font-bold">فروشگاه</h2>
          <Link className="block text-ink-soft hover:text-brand-dark" href="/products">
            همهٔ محصولات
          </Link>
          <Link className="block text-ink-soft hover:text-brand-dark" href="/cart">
            سبد خرید
          </Link>
          <Link className="block text-ink-soft hover:text-brand-dark" href="/checkout">
            تکمیل سفارش
          </Link>
        </nav>

        <nav aria-label="پیوندهای اطلاعاتی" className="space-y-2 text-sm">
          <h2 className="mb-3 font-bold">شفافیت</h2>
          <Link className="block text-ink-soft hover:text-brand-dark" href="/about">
            محدودهٔ این نسخه
          </Link>
          <a
            className="block text-ink-soft hover:text-brand-dark"
            href="https://github.com/ammarpe123-ai/digital-products-store"
            rel="noreferrer noopener"
            target="_blank"
          >
            مخزن کد
          </a>
          <Link className="block text-ink-soft hover:text-brand-dark" href="/admin/login">
            ورود مدیر
          </Link>
        </nav>

        <div className="space-y-2 text-sm">
          <h2 className="mb-3 font-bold">وضعیت سامانه</h2>
          <p className="text-ink-soft">
            پرداخت: <span className="font-semibold text-accent">پیکربندی نشده / فقط دمو</span>
          </p>
          <p className="text-ink-soft">
            تحویل فایل: <span className="font-semibold text-accent">فقط فایل نمایشی</span>
          </p>
          <p className="text-ink-soft">
            حساب کاربری: <span className="font-semibold text-accent">در مرحلهٔ بعد</span>
          </p>
        </div>
      </div>

      <div className="border-t border-ink/10 py-5 text-center text-xs text-ink-soft">
        این پروژه در مرحلهٔ پایه است؛ هیچ ادعای فروش واقعی، مجوز تجاری یا پرداخت عملیاتی ندارد.
      </div>
    </footer>
  );
}
