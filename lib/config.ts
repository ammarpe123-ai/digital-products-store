import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { isDatabaseConfigured } from '@/lib/db/client';

export const MIN_SECRET_LENGTH = 32;

export type StorageProviderId = 'none' | 'local';

export interface AppConfig {
  isProduction: boolean;
  demoPaymentsEnabled: boolean;
  paymentProvider: 'none' | 'mock';
  admin: {
    enabled: boolean;
    passwordHash: string | null;
    sessionSecret: string | null;
  };
  downloadSecret: string | null;
  database: {
    configured: boolean;
  };
  storage: {
    provider: StorageProviderId;
    directory: string | null;
    configured: boolean;
  };
  warnings: string[];
}

function readEnv(name: string): string | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const value = raw.trim();
  return value.length > 0 ? value : undefined;
}

export function isValidPasswordHash(hash: string | undefined | null): hash is string {
  return (
    typeof hash === 'string' &&
    /^scrypt\$\d+\$\d+\$\d+\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/.test(hash)
  );
}

let ephemeralDownloadSecret: string | null = null;

function getEphemeralDownloadSecret(): string {
  ephemeralDownloadSecret ??= randomBytes(32).toString('base64url');
  return ephemeralDownloadSecret;
}

/** Test hook: clears the process-local ephemeral secret. */
export function resetConfigCache(): void {
  ephemeralDownloadSecret = null;
}

function resolveStorage(): AppConfig['storage'] {
  const requested = (readEnv('PRIVATE_STORAGE_PROVIDER') ?? 'none').toLowerCase();
  const directory = readEnv('PRIVATE_STORAGE_DIR');

  if (requested !== 'none' && requested !== 'local') {
    return { provider: 'none', directory: null, configured: false };
  }
  if (requested === 'none' || !directory) {
    return { provider: 'none', directory: null, configured: false };
  }

  const resolved = path.resolve(/* turbopackIgnore: true */ process.cwd(), directory);
  const publicDir = path.resolve(process.cwd(), 'public');
  // A "private" directory inside public/ would be served directly by Next.js.
  if (resolved === publicDir || resolved.startsWith(`${publicDir}${path.sep}`)) {
    return { provider: 'none', directory: null, configured: false };
  }
  return { provider: 'local', directory: resolved, configured: true };
}

export function getConfig(): AppConfig {
  const isProduction = process.env.NODE_ENV === 'production';
  const warnings: string[] = [];

  const demoFlag = readEnv('DEMO_PAYMENTS_ENABLED') === 'true';
  if (demoFlag && isProduction) {
    warnings.push('DEMO_PAYMENTS_ENABLED is ignored in production.');
  }
  const demoPaymentsEnabled = demoFlag && !isProduction;

  const requestedProvider = (readEnv('PAYMENT_PROVIDER') ?? 'none').toLowerCase();
  if (requestedProvider !== 'none' && requestedProvider !== 'mock') {
    warnings.push(`Unsupported PAYMENT_PROVIDER "${requestedProvider}" was ignored.`);
  }
  const paymentProvider =
    demoPaymentsEnabled && requestedProvider === 'mock' ? 'mock' : 'none';

  const passwordHash = readEnv('ADMIN_PASSWORD_HASH') ?? null;
  const sessionSecret = readEnv('ADMIN_SESSION_SECRET') ?? null;
  if (passwordHash && !isValidPasswordHash(passwordHash)) {
    warnings.push('ADMIN_PASSWORD_HASH is malformed; admin access stays disabled.');
  }
  if (sessionSecret && sessionSecret.length < MIN_SECRET_LENGTH) {
    warnings.push(
      `ADMIN_SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters; admin access stays disabled.`,
    );
  }
  const adminEnabled =
    isValidPasswordHash(passwordHash) &&
    typeof sessionSecret === 'string' &&
    sessionSecret.length >= MIN_SECRET_LENGTH;

  let downloadSecret = readEnv('DOWNLOAD_SIGNING_SECRET') ?? null;
  if (downloadSecret && downloadSecret.length < MIN_SECRET_LENGTH) {
    warnings.push(
      `DOWNLOAD_SIGNING_SECRET must be at least ${MIN_SECRET_LENGTH} characters; downloads stay disabled.`,
    );
    downloadSecret = null;
  }
  if (!downloadSecret) {
    if (isProduction) {
      warnings.push('DOWNLOAD_SIGNING_SECRET is missing; downloads are disabled in production.');
    } else {
      downloadSecret = getEphemeralDownloadSecret();
      warnings.push(
        'DOWNLOAD_SIGNING_SECRET is not set; using an ephemeral development secret. Links stop working after a restart.',
      );
    }
  }

  const databaseConfigured = isDatabaseConfigured();
  if (!databaseConfigured) {
    warnings.push(
      'DATABASE_URL is missing; catalogue, checkout, orders, admin and downloads are disabled.',
    );
  }

  const storage = resolveStorage();
  if (!storage.configured) {
    warnings.push(
      'Private file storage is not configured; only demo text delivery is available.',
    );
  }

  return {
    isProduction,
    demoPaymentsEnabled,
    paymentProvider,
    admin: {
      enabled: adminEnabled,
      passwordHash: adminEnabled ? passwordHash : null,
      sessionSecret: adminEnabled ? sessionSecret : null,
    },
    downloadSecret,
    database: { configured: databaseConfigured },
    storage,
    warnings,
  };
}
