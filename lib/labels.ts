import type { OrderStatus } from '@/lib/types';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'در انتظار پرداخت',
  demo_paid: 'پرداخت آزمایشی (دمو)',
  paid: 'پرداخت‌شده',
  fulfilled: 'تحویل‌شده',
  cancelled: 'لغوشده',
};

export const ORDER_STATUS_TONES: Record<OrderStatus, string> = {
  awaiting_payment: 'bg-amber-100 text-amber-900',
  demo_paid: 'bg-sky-100 text-sky-900',
  paid: 'bg-emerald-100 text-emerald-900',
  fulfilled: 'bg-emerald-100 text-emerald-900',
  cancelled: 'bg-stone-200 text-stone-700',
};

const dateTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDateTimeFa(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFormatter.format(date);
}

export const PAYMENT_PROVIDER_LABELS: Record<string, string> = {
  'mock-sandbox': 'درگاه آزمایشی (دمو)',
  zarinpal: 'زرین‌پال',
  none: 'پیکربندی نشده',
};

export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at < 1) return '—';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(1, Math.min(3, local.length - 1)))}@${domain}`;
}
