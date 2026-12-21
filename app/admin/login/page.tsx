import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/login-form';
import { getAdminSession } from '@/lib/auth/admin';
import { getConfig } from '@/lib/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ورود مدیر',
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const config = getConfig();
  const session = await getAdminSession();
  if (session) redirect('/admin');

  return (
    <div className="container-page py-14">
      <div className="mx-auto max-w-lg">
        <h1 className="text-2xl font-black">ورود مدیر</h1>
        <p className="mt-2 text-sm leading-7 text-ink-soft">
          بخش مدیریت در این نسخه فقط برای بازبینی سفارش‌ها و تغییر محدود محصولات است. امکان
          علامت‌گذاری دستی «پرداخت‌شده» وجود ندارد.
        </p>

        {config.admin.enabled ? (
          <LoginForm />
        ) : (
          <div className="card mt-8 p-6">
            <h2 className="text-lg font-extrabold text-accent">ورود مدیر غیرفعال است</h2>
            <p className="mt-2 text-sm leading-7 text-ink-soft">
              تا زمانی که هش رمز عبور و کلید نشست تنظیم نشوند، هیچ مسیر مدیریتی باز نمی‌شود.
              این حالت امن پیش‌فرض است.
            </p>
            <ol className="mt-4 list-decimal space-y-3 pr-5 text-xs leading-6 text-ink-soft">
              <li>
                یک رمز طولانی بسازید و هش آن را تولید کنید:
                <pre dir="ltr" className="mt-1 overflow-x-auto rounded-xl bg-sand p-3 text-left">
                  npm run admin:hash -- &quot;a-long-password&quot;
                </pre>
              </li>
              <li>
                یک کلید نشست بسازید:
                <pre dir="ltr" className="mt-1 overflow-x-auto rounded-xl bg-sand p-3 text-left">
                  npm run gen:secret
                </pre>
              </li>
              <li>
                مقدارها را فقط در <code dir="ltr">.env.local</code> قرار دهید:
                <pre dir="ltr" className="mt-1 overflow-x-auto rounded-xl bg-sand p-3 text-left">
                  ADMIN_PASSWORD_HASH=...{'\n'}ADMIN_SESSION_SECRET=...
                </pre>
              </li>
              <li>سرور را دوباره اجرا کنید. رمز خام را هیچ‌جا ذخیره نکنید.</li>
            </ol>
            <p className="mt-4 text-[11px] leading-6 text-ink-soft">
              راهنمای کامل در <code dir="ltr">docs/SECURITY.md</code> آمده است.
            </p>
            <Link href="/" className="btn btn-secondary mt-5">
              بازگشت به فروشگاه
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
