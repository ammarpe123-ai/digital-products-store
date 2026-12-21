import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';

export const dynamic = 'force-dynamic';

export function GET() {
  const config = getConfig();
  return NextResponse.json(
    {
      status: 'ok',
      mode: config.demoPaymentsEnabled ? 'demo' : 'production-gated',
      paymentProvider: config.paymentProvider,
      downloadsEnabled: config.downloadSecret !== null,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
