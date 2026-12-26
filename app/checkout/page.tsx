import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckoutForm } from '@/components/checkout-form';
import { getConfig } from '@/lib/config';
import { loadActiveCatalog } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'تکمیل سفارش',
  description: 'مرز سفارش و پرداخت در نسخهٔ نمایشی فروشگاه.',
};

export default async function CheckoutPage() {
  const config = getConfig();
  const { products } = await loadActiveCatalog();
  const demoMode = config.paymentProvider === 'mock' || (config.paymentProvider === 'zarinpal' && config.zarinpal.sandbox);
  const paymentConfigured = config.paymentProvider !== 'none';

  return (
    <div className="container-page py-12">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-black sm:text-4xl">تکمیل سفارش</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          این صفحه مرز میان فروشگاه و پرداخت است. درگاه پرداخت واقعی هنوز انتخاب و پیکربندی
          نشده است؛ بنابراین تکمیل سفارش فقط در حالت نمایشی یا پس از پیکربندی امن ممکن می‌شود.
        </p>
      </header>

      {!config.database.configured ? (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-7 text-amber-950"
        >
          پایگاه دادهٔ سفارش‌ها پیکربندی نشده است؛ تکمیل سفارش غیرفعال است. برای فعال‌سازی،
          DATABASE_URL را تنظیم کنید و مهاجرت‌ها را اجرا کنید.
        </div>
      ) : null}

      {paymentConfigured && config.database.configured ? (
        <>
          {demoMode ? (
            <div
              role="note"
              className="mt-6 rounded-2xl border border-sky-300 bg-sky-50 p-4 text-sm leading-7 text-sky-950"
            >
              <strong className="font-extrabold">حالت پرداخت آزمایشی فعال است.</strong> این
              جریان برای توسعه است: نه پولی جابه‌جا می‌شود و نه فایل واقعی تحویل داده می‌شود.
              در محیط تولید، این آداپتور به‌صورت خودکار غیرفعال می‌شود.
            </div>
          ) : null}
          <CheckoutForm products={products} demoMode={demoMode} />
        </>
      ) : (
        <div className="card mt-8 max-w-3xl p-6 sm:p-8">
          <h2 className="text-lg font-extrabold text-accent">پرداخت آنلاین پیکربندی نشده است</h2>
          <p className="mt-3 text-sm leading-8 text-ink-soft">
            برای جلوگیری از ثبت پرداخت جعلی، ساخت سفارش در این وضعیت متوقف می‌شود. هیچ سفارشی
            ساخته نمی‌شود و هیچ لینک دانلودی صادر نمی‌گردد.
          </p>
          <div className="mt-5 rounded-2xl bg-sand p-4 text-xs leading-7 text-ink-soft">
            <p className="font-bold text-ink">برای توسعهٔ محلی:</p>
            <p>
              <code dir="ltr" className="rounded bg-white px-1">DEMO_PAYMENTS_ENABLED=true</code>{' '}
              و <code dir="ltr" className="rounded bg-white px-1">PAYMENT_PROVIDER=mock</code> را
              در <code dir="ltr">.env.local</code> تنظیم کنید.
            </p>
            <p className="mt-2 font-bold text-ink">برای تولید:</p>
            <p>
              ابتدا یک درگاه ایرانی مجاز انتخاب شود، سپس قرارداد و کلیدهای آن فقط از طریق
              متغیرهای محیطی امن اضافه شوند. راهنما در <code dir="ltr">docs/PAYMENTS.md</code>{' '}
              است.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/cart" className="btn btn-secondary">
              بازگشت به سبد
            </Link>
            <Link href="/about" className="btn btn-ghost">
              محدودهٔ این نسخه
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
