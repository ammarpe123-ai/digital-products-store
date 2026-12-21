import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemoPaymentClient } from '@/components/demo-payment-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'پرداخت آزمایشی',
  robots: { index: false, follow: false },
};

type PageProps = { searchParams: Promise<{ order?: string | string[] }> };

export default async function DemoPaymentPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const orderNumber = typeof params.order === 'string' ? params.order : '';
  if (!/^DP-[A-Z0-9]{6,16}$/.test(orderNumber)) notFound();

  return <DemoPaymentClient orderNumber={orderNumber} />;
}
