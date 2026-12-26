import Link from 'next/link';
export function SiteFooter() {
  return <footer className="mt-16 border-t border-white/10 bg-[#060a13]">
    <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-3"><span className="text-lg font-black tracking-[.14em] text-white">AURORA<span className="text-sky-300">.</span></span><p className="text-sm leading-8 text-slate-400">ابزارهای آنلاین فارسی برای فروش، محتوا، سئو و مدیریت کسب‌وکار.</p></div>
      <nav className="space-y-3 text-sm"><h2 className="font-bold text-white">ابزارها</h2><Link className="block text-slate-400 hover:text-sky-300" href="/tools">همه ابزارها</Link><Link className="block text-slate-400 hover:text-sky-300" href="/tools/price-calculator">محاسبه قیمت و سود</Link><Link className="block text-slate-400 hover:text-sky-300" href="/tools/seo-audit">بررسی سئو</Link></nav>
      <nav className="space-y-3 text-sm"><h2 className="font-bold text-white">اطلاعات</h2><Link className="block text-slate-400 hover:text-sky-300" href="/about">درباره پلتفرم</Link><Link className="block text-slate-400 hover:text-sky-300" href="/cart">سبد خرید</Link><Link className="block text-slate-400 hover:text-sky-300" href="/admin/login">مدیریت</Link></nav>
      <div className="space-y-3 text-sm"><h2 className="font-bold text-white">وضعیت سرویس</h2><p className="text-slate-400">پرداخت آنلاین: در انتظار اتصال درگاه</p><p className="text-slate-400">ابزارهای مرورگر: فعال</p><p className="text-slate-400">پشتیبانی فارسی و راست‌چین</p></div>
    </div>
    <div className="border-t border-white/10 py-5 text-center text-xs text-slate-500">© AURORA Tools — استفاده مسئولانه از ابزارها</div>
  </footer>;
}
