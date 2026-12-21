import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';
import * as schema from '@/lib/db/schema';
import { seedCatalog } from '@/lib/db/seed';

export type TestDatabase = NodePgDatabase<typeof schema>;

/**
 * Integration tests need a real PostgreSQL server. Set TEST_DATABASE_URL (or
 * DATABASE_URL) to a database the test user may create schemas in. Every test
 * file gets its own schema, so files can run in parallel and nothing touches a
 * developer database's public schema.
 */
export const TEST_DATABASE_URL = (
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  ''
).trim();

export function isDatabaseAvailable(): boolean {
  return TEST_DATABASE_URL.length > 0;
}

if (!isDatabaseAvailable()) {
  console.warn(
    '[tests] TEST_DATABASE_URL/DATABASE_URL is not set; database integration tests are skipped.',
  );
}

export interface TestDatabaseContext {
  db: TestDatabase;
  pool: Pool;
  schemaName: string;
  /** DATABASE_URL that points this process at the isolated schema. */
  url: string;
  reset(): Promise<void>;
  cleanup(): Promise<void>;
}

function urlWithSchema(schemaName: string): string {
  const url = new URL(TEST_DATABASE_URL);
  url.searchParams.set('options', `-c search_path=${schemaName}`);
  return url.toString();
}

export async function createTestDatabase(): Promise<TestDatabaseContext> {
  if (!isDatabaseAvailable()) {
    throw new Error('TEST_DATABASE_URL is required for database integration tests.');
  }

  const schemaName = `dps_test_${randomBytes(6).toString('hex')}`;
  const admin = new Client({ connectionString: TEST_DATABASE_URL });
  await admin.connect();
  await admin.query(`create schema "${schemaName}"`);
  await admin.end();

  const url = urlWithSchema(schemaName);
  const pool = new Pool({ connectionString: url, max: 4 });
  const db = drizzle(pool, { schema });

  await migrate(db, {
    migrationsFolder: path.resolve(process.cwd(), 'drizzle'),
    migrationsSchema: schemaName,
    migrationsTable: '__drizzle_migrations',
  });
  await seedCatalog(db);

  return {
    db,
    pool,
    schemaName,
    url,
    async reset() {
      await pool.query(
        'truncate table audit_log, payment_events, download_entitlements, payment_attempts, order_items, orders, products cascade',
      );
      await seedCatalog(db);
    },
    async cleanup() {
      await pool.end().catch(() => undefined);
      const dropper = new Client({ connectionString: TEST_DATABASE_URL });
      await dropper.connect();
      await dropper.query(`drop schema if exists "${schemaName}" cascade`);
      await dropper.end();
    },
  };
}
