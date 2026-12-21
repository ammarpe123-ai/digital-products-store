import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyPassword } from '@/lib/auth/password';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSession,
  verifyAdminSession,
  type AdminSessionPayload,
} from '@/lib/auth/session';
import { getConfig } from '@/lib/config';
import { clearRateLimit, rateLimit } from '@/lib/rate-limit';

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const config = getConfig();
  if (!config.admin.enabled || !config.admin.sessionSecret) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminSession(token, config.admin.sessionSecret);
}

export async function requireAdminOrRedirect(): Promise<AdminSessionPayload> {
  const session = await getAdminSession();
  if (!session) redirect('/admin/login');
  return session;
}

export type AdminLoginResult =
  | { ok: true }
  | { ok: false; message: string; retryAfterSeconds?: number };

export async function attemptAdminLogin(
  password: string,
  clientIp: string,
): Promise<AdminLoginResult> {
  const config = getConfig();
  if (!config.admin.enabled || !config.admin.passwordHash || !config.admin.sessionSecret) {
    return { ok: false, message: 'ورود مدیر پیکربندی نشده است.' };
  }

  const limitKey = `admin-login:${clientIp}`;
  const limit = rateLimit(limitKey, { limit: LOGIN_LIMIT, windowMs: LOGIN_WINDOW_MS });
  if (!limit.ok) {
    return {
      ok: false,
      message: 'تعداد تلاش‌های ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.',
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  if (!verifyPassword(password, config.admin.passwordHash)) {
    return { ok: false, message: 'رمز عبور نامعتبر است.' };
  }

  clearRateLimit(limitKey);
  const token = await createAdminSession(config.admin.sessionSecret);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProduction,
    path: '/',
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
  return { ok: true };
}

export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}
