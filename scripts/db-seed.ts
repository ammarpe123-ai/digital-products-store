import { closeDatabase } from '../lib/db/client';
import { seedCatalog } from '../lib/db/seed';

async function main(): Promise<void> {
  const seeded = await seedCatalog();
  console.log(`[db:seed] seed catalogue ensured (${seeded} products)`);
}

main()
  .catch((error: unknown) => {
    console.error('[db:seed] failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
