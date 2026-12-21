'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { attemptAdminLogin, destroyAdminSession } from '@/lib/auth/admin';
import { adminLoginSchema } from '@/lib/validation';

export async function loginAction(
  _previousState: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const parsed = adminLoginSchema.safeParse({ password: formData.get('password') });
  if (!parsed.success) {
    return { error: 'رمز عبور را وارد کنید.' };
  }

  const headerStore = await headers();
  const forwarded = headerStore.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || 'unknown';
  const result = await attemptAdminLogin(parsed.data.password, ip);
  if (!result.ok) {
    return { error: result.message };
  }

  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  await destroyAdminSession();
  redirect('/admin/login');
}
