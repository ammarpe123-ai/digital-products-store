#!/usr/bin/env node
/**
 * Regenerates migrations and removes drizzle-kit's hardcoded `"public".`
 * qualifiers. The schema must stay search_path-relative so the same migration
 * can run in the default schema, in CI, and in a per-test schema.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dir = path.join(root, 'drizzle');

execFileSync('npx', ['drizzle-kit', 'generate', ...process.argv.slice(2)], {
  stdio: 'inherit',
});

let rewritten = 0;
for (const name of readdirSync(dir)) {
  if (!name.endsWith('.sql')) continue;
  const file = path.join(dir, name);
  const sql = readFileSync(file, 'utf8');
  const stripped = sql.replace(/"public"\./g, '');
  if (stripped !== sql) {
    writeFileSync(file, stripped);
    rewritten += 1;
  }
}

console.log(`Schema-qualifier cleanup: ${rewritten} migration file(s) rewritten.`);
