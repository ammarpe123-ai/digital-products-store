'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/components/cart-provider';
import { formatNumberFa } from '@/lib/money';

const links = [
  { href: '/', label: 'خانه' },
  { href: '/tools', label: 'ابزارها' },
  { href: '/about', label: 'درباره ما' },
];
function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
export function SiteHeader() {
  const pathname = usePathname();
  const { count, ready } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080e1b]/90 backdrop-blur-xl">
      <div className="container-page flex h-[76px] items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-3" aria-label="AURORA، صفحه اصلی">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-sky-300/30 bg-sky-400/10 text-lg font-black text-sky-300">A</span>
          <span className="text-lg font-black tracking-[.12em] text-white">AURORA<span className="mr-1 text-[10px] font-medium tracking-normal text-sky-300">TOOLS</span></span>
        </Link>
        <nav aria-label="ناوبری اصلی" className="hidden items-center gap-2 sm:flex">
          {links.map(link=><Link key={link.href} href={link.href} aria-current={isActive(pathname,link.href)?'page':undefined} className={`rounded-xl px-4 py-2 text-sm transition-colors ${isActive(pathname,link.href)?'bg-sky-400/10 text-sky-300':'text-slate-300 hover:bg-white/5 hover:text-white'}`}>{link.label}</Link>)}
        </nav>
        <Link href="/cart" className="btn btn-secondary btn-sm border-white/10 bg-white/5 text-white hover:bg-white/10" aria-label={ready&&count>0?`سبد خرید، ${formatNumberFa(count)} کالا`:'سبد خرید'}>
          <span aria-hidden="true">▣</span><span>سبد خرید</span>
          {ready&&count>0?<span className="grid h-5 min-w-5 place-items-center rounded-full bg-sky-400 px-1 text-[11px] font-bold text-slate-950">{formatNumberFa(count)}</span>:null}
        </Link>
      </div>
      <nav aria-label="ناوبری موبایل" className="container-page flex gap-2 overflow-x-auto pb-2 sm:hidden">
        {links.map(link=><Link key={link.href} href={link.href} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-xs text-slate-300">{link.label}</Link>)}
      </nav>
    </header>
  );
}
