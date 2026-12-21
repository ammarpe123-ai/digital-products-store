'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page py-20">
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h1 className="text-2xl font-black">خطایی رخ داد</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          درخواست شما کامل نشد. جزئیات فنی برای جلوگیری از افشای اطلاعات نمایش داده نمی‌شود.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="btn btn-primary">
            تلاش دوباره
          </button>
          <Link href="/" className="btn btn-secondary">
            صفحهٔ اصلی
          </Link>
        </div>
      </div>
    </div>
  );
}
