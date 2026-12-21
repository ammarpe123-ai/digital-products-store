import { closeDatabase } from '../lib/db/client';
import { runMigrations } from '../lib/db/migrate';
import { seedCatalog } from '../lib/db/seed';

async function main(): Promise<void> {
  await runMigrations();
  const seeded = await seedCatalog();
  console.log(`[db:migrate] migrations applied; seed catalogue ensured (${seeded} products)`);
}

main()
  .catch((error: unknown) => {
    console.error('[db:migrate] failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
