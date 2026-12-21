import { createInterface } from 'node:readline/promises';
import { stdin, stdout, argv } from 'node:process';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../lib/auth/password.ts';

let password = argv[2];
if (!password) {
  const rl = createInterface({ input: stdin, output: stdout });
  password = await rl.question(`Admin password (min ${MIN_PASSWORD_LENGTH} chars): `);
  rl.close();
}

try {
  process.stdout.write(`ADMIN_PASSWORD_HASH=${hashPassword(password)}\n`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
