'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/components/cart-provider';
import { formatNumberFa } from '@/lib/money';

const links = [
  { href: '/', label: 'خانه' },
  { href: '/products', label: 'محصولات' },
  { href: '/about', label: 'دربارهٔ این نسخه' },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const { count, ready } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-sand/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2" aria-label="فایل‌خانه، صفحهٔ اصلی">
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-lg font-black text-white"
          >
            ف
          </span>
          <span className="text-lg font-extrabold tracking-tight">
            فایل‌خانه
            <span className="mr-1 text-[11px] font-medium text-accent">(نمایشی)</span>
          </span>
        </Link>

        <nav aria-label="ناوبری اصلی" className="hidden items-center gap-1 sm:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(pathname, link.href) ? 'page' : undefined}
              className={`rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                isActive(pathname, link.href)
                  ? 'bg-brand-soft text-brand-dark'
                  : 'text-ink-soft hover:bg-white/70 hover:text-ink'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <Link
          href="/cart"
          className="btn btn-secondary btn-sm relative"
          aria-label={ready && count > 0 ? `سبد خرید، ${formatNumberFa(count)} کالا` : 'سبد خرید'}
        >
          <span aria-hidden="true">🛍</span>
          <span>سبد خرید</span>
          {ready && count > 0 ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">
              {formatNumberFa(count)}
            </span>
          ) : null}
        </Link>
      </div>

      <nav aria-label="ناوبری موبایل" className="container-page flex gap-1 overflow-x-auto pb-2 sm:hidden">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(pathname, link.href) ? 'page' : undefined}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
              isActive(pathname, link.href)
                ? 'bg-brand-soft text-brand-dark'
                : 'text-ink-soft hover:bg-white/70'
            }`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
