import type { Metadata } from 'next';
import Link from 'next/link';
import { tools } from '@/lib/tools/catalog';

export const metadata: Metadata = {
  title: 'ابزارهای آنلاین کسب‌وکار',
  description: 'مجموعه ابزارهای آنلاین فارسی برای فروشگاه‌ها و کسب‌وکارهای ایرانی؛ قیمت‌گذاری، فاکتور، تولید محتوا، سئو، بهینه‌سازی تصویر و مدیریت داده.',
  keywords: ['ابزار آنلاین فارسی','ابزار کسب و کار','محاسبه سود فروش','ساخت فاکتور آنلاین','سئو فارسی'],
};

export default function ToolsPage() {
  const groups = [...new Set(tools.map((tool) => tool.category))];
  return (
    <div className="container-page py-12">
      <header className="max-w-3xl">
        <p className="tool-eyebrow">AURORA WORKSPACE / TOOLS</p>
        <h1 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">ابزارهای کاربردی برای <span className="tool-gradient">کسب‌وکار واقعی</span></h1>
        <p className="mt-5 text-base leading-8 text-ink-soft">ده ابزار فارسی برای فروشندگان آنلاین، تولیدکنندگان محتوا و کسب‌وکارهای کوچک. هر ابزار صفحه اختصاصی، راهنمای استفاده و خروجی قابل استفاده دارد.</p>
      </header>
      <div className="mt-12 space-y-12">
        {groups.map((group) => (
          <section key={group} aria-labelledby={group.replaceAll(' ','-')}>
            <h2 id={group.replaceAll(' ','-')} className="mb-5 text-xl font-extrabold">{group}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tools.filter((tool) => tool.category === group).map((tool,index) => (
                <Link key={tool.slug} href={`/tools/${tool.slug}`} className="tool-card group">
                  <div className="flex items-center justify-between gap-3">
                    <span className="tool-card-number">{String(index+1).padStart(2,'0')}</span>
                    <span className="text-xs text-sky-300">باز کردن ابزار ↗</span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold group-hover:text-sky-300">{tool.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-ink-soft">{tool.short}</p>
                  <div className="mt-5 flex flex-wrap gap-2">{tool.keywords.slice(0,2).map(k=><span className="tool-tag" key={k}>{k}</span>)}</div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <section className="tool-callout mt-14">
        <h2 className="text-2xl font-black">ابزارها باید وقت و هزینه ذخیره کنند.</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-soft">خروجی‌ها را بررسی کنید و فقط بر اساس نیاز واقعی کسب‌وکارتان از آن‌ها استفاده کنید. این نسخه هنوز درگاه پرداخت و پلن پولی عملیاتی ندارد.</p>
      </section>
    </div>
  );
}
