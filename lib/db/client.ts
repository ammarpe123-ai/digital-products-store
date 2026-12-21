import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '@/lib/db/schema';

export type AppDatabase = NodePgDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];
/** Anything that can run queries: the pool-backed database or an open transaction. */
export type Executor = AppDatabase | Transaction;

export class DatabaseNotConfiguredError extends Error {
  readonly code = 'DATABASE_NOT_CONFIGURED';

  constructor() {
    super('DATABASE_URL is not configured.');
    this.name = 'DatabaseNotConfiguredError';
  }
}

const DEFAULT_POOL_MAX = 10;

let cached: { url: string; pool: Pool; db: AppDatabase } | null = null;

function readDatabaseUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function isDatabaseConfigured(): boolean {
  return readDatabaseUrl() !== null;
}

export function getDatabaseUrl(): string {
  const url = readDatabaseUrl();
  if (!url) throw new DatabaseNotConfiguredError();
  if (!/^postgres(ql)?:\/\//i.test(url)) {
    throw new DatabaseNotConfiguredError();
  }
  return url;
}

function poolMax(): number {
  const parsed = Number(process.env.DATABASE_POOL_MAX ?? '');
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 50 ? parsed : DEFAULT_POOL_MAX;
}

export function getPool(): Pool {
  const url = getDatabaseUrl();
  if (!cached || cached.url !== url) {
    if (cached) void cached.pool.end().catch(() => undefined);
    const pool = new Pool({
      connectionString: url,
      max: poolMax(),
      application_name: 'digital-products-store',
      // Fail fast instead of hanging a request behind an unreachable database.
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
    });
    pool.on('error', (error) => {
      console.error('database_pool_error', error instanceof Error ? error.message : 'unknown');
    });
    cached = { url, pool, db: drizzle(pool, { schema }) };
  }
  return cached.pool;
}

export function getDb(): AppDatabase {
  getPool();
  if (!cached) throw new DatabaseNotConfiguredError();
  return cached.db;
}

export async function closeDatabase(): Promise<void> {
  if (!cached) return;
  const { pool } = cached;
  cached = null;
  await pool.end().catch(() => undefined);
}
