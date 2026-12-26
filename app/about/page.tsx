import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'درباره AURORA Tools',
  description: 'معرفی ابزارهای آنلاین فارسی AURORA برای فروشندگان، بازاریاب‌ها و کسب‌وکارهای ایرانی.',
};

const principles = [
  'ابزار باید یک کار مشخص را سریع‌تر و دقیق‌تر انجام دهد.',
  'ورودی و خروجی هر ابزار باید شفاف و قابل بررسی باشد.',
  'فایل‌های محلی مانند تصویر و CSV تا جای ممکن در مرورگر پردازش می‌شوند.',
  'هیچ عدد، خروجی یا امتیازی نباید به‌عنوان تضمین فروش، رتبه گوگل یا نتیجه حقوقی معرفی شود.',
];

export default function AboutPage() {
  return <div className="container-page py-14">
    <div className="max-w-3xl">
      <p className="tool-eyebrow">ABOUT AURORA</p>
      <h1 className="mt-4 text-4xl font-black">ابزارهای ساده برای کارهای جدی</h1>
      <p className="mt-5 text-sm leading-9 text-ink-soft">AURORA یک فضای ابزار فارسی با تمرکز بر نیازهای عملی فروشگاه‌های اینترنتی و کسب‌وکارهای کوچک است. نسخه فعلی ده ابزار کاربردی مرورگرمحور دارد. قابلیت‌های ابری، حساب کاربری و فروش اشتراک هنوز در مرحله پیاده‌سازی هستند.</p>
      <section className="tool-callout mt-8">
        <h2 className="text-xl font-extrabold">اصول محصول</h2>
        <ul className="mt-4 space-y-3 text-sm leading-8 text-slate-300">{principles.map(p=><li key={p}>• {p}</li>)}</ul>
      </section>
      <section className="mt-8 rounded-2xl border border-white/10 bg-[#0c1627] p-6">
        <h2 className="text-lg font-extrabold">وضعیت فعلی</h2>
        <p className="mt-3 text-sm leading-8 text-ink-soft">ابزارهای محلی در مرورگر اجرا می‌شوند. درگاه پرداخت ایرانی، حساب مشتری، پلن پولی، دامنه نهایی و استقرار عملیاتی هنوز فعال نشده‌اند. تا زمان تأیید تراکنش توسط سرور، هیچ دسترسی پولی یا سفارش پرداخت‌شده‌ای نباید ادعا شود.</p>
      </section>
      <Link href="/tools" className="btn btn-primary mt-8">مشاهده ابزارها</Link>
    </div>
  </div>;
}
