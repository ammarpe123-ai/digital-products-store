import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { getDb, type AppDatabase } from '@/lib/db/client';

export function migrationsFolder(): string {
  return path.resolve(process.cwd(), 'drizzle');
}

/**
 * Applies every committed migration. Migrations are idempotent bookkeeping
 * records: the journal in `drizzle/meta` decides what still has to run.
 */
export async function runMigrations(
  options: { db?: AppDatabase; migrationsSchema?: string } = {},
): Promise<void> {
  const db = options.db ?? getDb();
  await migrate(db, {
    migrationsFolder: migrationsFolder(),
    migrationsTable: '__drizzle_migrations',
    ...(options.migrationsSchema ? { migrationsSchema: options.migrationsSchema } : {}),
  });
}
