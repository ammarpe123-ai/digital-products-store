import Link from 'next/link';
import { logoutAction } from '@/app/admin/login/actions';
import { requireAdminOrRedirect } from '@/lib/auth/admin';

export const dynamic = 'force-dynamic';

const navItems = [
  { href: '/admin', label: 'داشبورد' },
  { href: '/admin/orders', label: 'سفارش‌ها' },
  { href: '/admin/products', label: 'محصولات' },
];

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminOrRedirect();

  return (
    <div className="container-page py-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-card border border-ink/10 bg-white/80 p-4">
        <div>
          <p className="text-xs text-ink-soft">پنل مدیریت</p>
          <p className="text-lg font-extrabold">فایل‌خانه</p>
        </div>
        <nav aria-label="ناوبری مدیریت" className="flex flex-wrap gap-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3 py-2 text-sm font-medium text-ink-soft hover:bg-sand hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <form action={logoutAction}>
          <button type="submit" className="btn btn-secondary btn-sm">
            خروج
          </button>
        </form>
      </div>
      {children}
    </div>
  );
}
