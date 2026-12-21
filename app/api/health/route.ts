import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { getPool } from '@/lib/db/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function databaseHealth(): Promise<{ reachable: boolean; products: number | null }> {
  try {
    const result = await getPool().query<{ products: string }>(
      'select count(*)::text as products from products',
    );
    return { reachable: true, products: Number(result.rows[0]?.products ?? 0) };
  } catch {
    return { reachable: false, products: null };
  }
}

export async function GET() {
  const config = getConfig();
  const database = config.database.configured
    ? await databaseHealth()
    : { reachable: false, products: null };

  const degraded = config.database.configured && !database.reachable;

  return NextResponse.json(
    {
      status: degraded ? 'degraded' : 'ok',
      mode: config.demoPaymentsEnabled ? 'demo' : 'production-gated',
      paymentProvider: config.paymentProvider,
      database: config.database.configured ? 'configured' : 'missing',
      databaseReachable: config.database.configured ? database.reachable : null,
      catalogProducts: database.products,
      storage: config.storage.provider,
      downloadsEnabled: config.downloadSecret !== null,
    },
    { status: degraded ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
