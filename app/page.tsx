import type { Metadata } from 'next';
import Link from 'next/link';
import { tools } from '@/lib/tools/catalog';

export const metadata: Metadata = {\n  title: 'ابزارهای آنلاین فارسی برای کسب‌وکارها',\n  description: '۱۰ ابزار فارسی برای محاسبه سود، فاکتور، تولید توضیحات محصول، کپشن اینستاگرام، بررسی سئو، فشرده‌سازی تصویر و مدیریت فروش.',\n  keywords: ['ابزار آنلاین فارسی','ابزار فروشگاه اینترنتی','محاسبه سود فروش','ساخت فاکتور آنلاین','ابزار سئو فارسی'],\n};\n\nexport default function HomePage() {
  const featured = tools.slice(0, 6);
  return (
    <>
      <section className="container-page grid min-h-[620px] items-center gap-12 py-16 lg:grid-cols-[1.05fr_.95fr]">
        <div>
          <span className="tool-eyebrow">AURORA / BUSINESS TOOLKIT</span>
          <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.45] sm:text-6xl">ابزارهای دقیق برای <span className="tool-gradient">کارهای واقعی</span></h1>
          <p className="mt-6 max-w-2xl text-base leading-9 text-ink-soft">مجموعه‌ای از ابزارهای فارسی برای فروش آنلاین، تولید محتوا، سئو و مدیریت کسب‌وکار. سریع، ساده و با طراحی مینیمال؛ پردازش‌های محلی بدون آپلود فایل‌های شما.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/tools" className="btn btn-primary">مشاهده ۱۰ ابزار <span aria-hidden="true">←</span></Link>
            <Link href="/about" className="btn btn-secondary">دربارهٔ پلتفرم</Link>
          </div>
          <div className="mt-12 grid max-w-lg grid-cols-3 gap-3">
            {[['۱۰','ابزار کاربردی'],['۰','نیاز به نصب'],['RTL','کاملاً فارسی']].map(([n,l])=><div key={l} className="tool-stat"><strong>{n}</strong><span>{l}</span></div>)}
          </div>
        </div>
        <div className="tool-hero-visual">
          <div className="tool-orbit tool-orbit-one" />
          <div className="tool-orbit tool-orbit-two" />
          <div className="tool-hero-core"><span>A</span><small>WORK SMARTER</small></div>
          <div className="tool-float tool-float-a">✦ ابزارهای کسب‌وکار</div>
          <div className="tool-float tool-float-b">⌘ خروجی سریع</div>
        </div>
      </section>
      <section className="container-page pb-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="tool-eyebrow">THE TOOLBOX</p><h2 className="mt-2 text-3xl font-black">ابزارهایی که کار را جلو می‌برند</h2><p className="mt-3 text-sm text-ink-soft">برای کارهای پرتکرار فروشگاه‌ها و کسب‌وکارهای ایرانی.</p></div>
          <Link href="/tools" className="text-sm font-bold text-sky-300 hover:text-white">همه ابزارها ←</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((tool,i)=><Link key={tool.slug} href={`/tools/${tool.slug}`} className="tool-card group"><span className="tool-card-number">{String(i+1).padStart(2,'0')}</span><h3 className="mt-5 text-lg font-bold group-hover:text-sky-300">{tool.title}</h3><p className="mt-3 text-sm leading-7 text-ink-soft">{tool.short}</p><span className="mt-6 inline-block text-xs text-sky-300">ورود به ابزار ↗</span></Link>)}
        </div>
      </section>
      <section className="container-page pb-20">
        <div className="tool-callout"><p className="tool-eyebrow">BUILT FOR PRACTICAL WORK</p><h2 className="mt-3 text-2xl font-black">کمتر وقت تلف کن؛ دقیق‌تر تصمیم بگیر.</h2><p className="mt-3 max-w-2xl text-sm leading-8 text-ink-soft">ابزارها با تمرکز بر نیازهای عملی ساخته شده‌اند. نسخه فعلی، هسته کاربردی را ارائه می‌کند؛ فروش اشتراک و پرداخت واقعی پس از تکمیل اتصال درگاه و زیرساخت حساب کاربری فعال خواهد شد.</p><Link href="/tools" className="btn btn-primary mt-6">شروع استفاده</Link></div>
      </section>
    </>
  );
}
