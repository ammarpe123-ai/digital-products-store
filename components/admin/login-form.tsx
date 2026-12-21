'use client';

import { useActionState } from 'react';
import { loginAction } from '@/app/admin/login/actions';
import { SubmitButton } from '@/components/submit-button';

export function LoginForm() {
  const [state, formAction] = useActionState(loginAction, {});

  return (
    <form action={formAction} className="card mt-8 p-6">
      <div>
        <label className="label" htmlFor="admin-password">
          رمز عبور مدیر
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          className="field"
          autoComplete="current-password"
          required
          maxLength={256}
        />
      </div>
      <div role="alert" aria-live="assertive" className="mt-3 min-h-5 text-sm font-semibold text-accent">
        {state.error ?? ''}
      </div>
      <SubmitButton className="btn btn-primary mt-2 w-full">ورود</SubmitButton>
      <p className="mt-4 text-[11px] leading-6 text-ink-soft">
        این ورود فقط برای مالک سامانه است. تلاش‌های ناموفق محدود می‌شوند و نشست با کوکی
        HttpOnly و SameSite=Strict نگه‌داری می‌شود.
      </p>
    </form>
  );
}
