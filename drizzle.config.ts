import { defineConfig } from 'drizzle-kit';

/**
 * Migration generation only. Applying migrations at runtime is done by
 * `lib/db/migrate.ts` (see `npm run db:migrate`), which never needs a schema
 * compiler and therefore works in a production container.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './lib/db/schema.ts',
  out: './drizzle',
  strict: true,
  verbose: true,
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://127.0.0.1:5432/postgres',
  },
});
