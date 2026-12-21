import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'دربارهٔ این نسخه',
  description: 'محدوده، محدودیت‌ها و تصمیم‌های امنیتی مرحلهٔ اول فروشگاه.',
};

export default function AboutPage() {
  return (
    <div className="container-page py-12">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-black sm:text-4xl">این نسخه چه چیزی هست و چه چیزی نیست</h1>
        <p className="mt-4 text-sm leading-8 text-ink-soft">
          این مخزن مرحلهٔ اول یک فروشگاه محصولات دیجیتال فارسی است. هدف، ساخت پایه‌ای قابل اجرا،
          قابل آزمون و قابل بازبینی است؛ نه راه‌اندازی فروش واقعی. هر ادعایی دربارهٔ محصول،
          پرداخت یا تحویل باید با شواهد فنی پشتیبانی شود و در این نسخه چنین شواهدی وجود ندارد.
        </p>

        <section className="card mt-8 p-6" aria-labelledby="real-heading">
          <h2 id="real-heading" className="text-lg font-extrabold">
            آنچه واقعاً کار می‌کند
          </h2>
          <ul className="mt-4 space-y-2 text-sm leading-7 text-ink-soft">
            <li>• رابط فارسی راست‌به‌چپ و موبایل‌محور با صفحهٔ خانه، فهرست، جست‌وجو و جزئیات</li>
            <li>• سبد خرید سمت مرورگر با اعتبارسنجی و محاسبهٔ دوبارهٔ قیمت در سرور</li>
            <li>• اعتبارسنجی ورودی، محدودیت نرخ درخواست و سرصفحه‌های امنیتی</li>
            <li>• مرز پرداخت با آداپتور صندوق‌شنی صریح و درگاه واقعی غیرفعال</li>
            <li>• تحویل فایل نمایشی فقط پس از تأیید پرداخت آزمایشی سمت سرور</li>
            <li>• پایهٔ مدیریت با ورود رمز عبور، کوکی امضاشده و غیرفعال‌بودن پیش‌فرض</li>
          </ul>
        </section>

        <section className="card mt-4 p-6" aria-labelledby="not-real-heading">
          <h2 id="not-real-heading" className="text-lg font-extrabold">
            آنچه واقعی نیست
          </h2>
          <ul className="mt-4 space-y-2 text-sm leading-7 text-ink-soft">
            <li>• هیچ محصولی کالای واقعی یا دارای مجوز نیست؛ همه نمونه و با فایل نمایشی‌اند.</li>
            <li>• هیچ تراکنش بانکی انجام نمی‌شود و سفارش «پرداخت‌شدهٔ واقعی» وجود ندارد.</li>
            <li>• هیچ درگاه ایرانی متصل نشده و انتخاب آن تصمیم مالک محصول است.</li>
            <li>• هیچ فایل تجاری در مخزن نیست و لینک دانلود دائمی وجود ندارد.</li>
            <li>• حساب مشتری، ایمیل، پشتیبانی، مالیات و استرداد پیاده‌سازی نشده‌اند.</li>
            <li>• AOS یا هر عامل عملیاتی همیشه‌روشن بخشی از این نسخه نیست.</li>
          </ul>
        </section>

        <section className="card mt-4 p-6" aria-labelledby="security-heading">
          <h2 id="security-heading" className="text-lg font-extrabold">
            فرض‌های امنیتی
          </h2>
          <ul className="mt-4 space-y-2 text-sm leading-7 text-ink-soft">
            <li>• ذخیره‌سازی JSON فقط برای تک‌نمونه و توسعه است؛ برای تولید باید جایگزین شود.</li>
            <li>• محدودیت نرخ در حافظهٔ همان پروسه است و بین چند نمونه مشترک نیست.</li>
            <li>• محتوای امنیتی CSP به دلیل اسکریپت‌های درون‌خطی Next.js سست‌تر از حالت ایده‌آل است.</li>
            <li>• مدیر فقط با پیکربندی هش رمز و کلید نشست فعال می‌شود؛ وگرنه همه‌چیز بسته است.</li>
          </ul>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/products" className="btn btn-primary">
            دیدن محصولات نمونه
          </Link>
          <Link href="/cart" className="btn btn-secondary">
            سبد خرید
          </Link>
        </div>

        <p className="mt-8 text-xs leading-6 text-ink-soft">
          مستندات کامل راه‌اندازی، متغیرهای محیطی و نقشهٔ راه در README و پوشهٔ docs مخزن قرار
          دارد.
        </p>
      </div>
    </div>
  );
}
