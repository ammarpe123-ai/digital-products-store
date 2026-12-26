import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { isDatabaseConfigured } from '@/lib/db/client';

export const MIN_SECRET_LENGTH = 32;
export type StorageProviderId = 'none' | 'local';

export interface AppConfig {
  isProduction: boolean;
  demoPaymentsEnabled: boolean;
  paymentProvider: 'none' | 'mock' | 'zarinpal';
  livePaymentsEnabled: boolean;
  zarinpal: { configured: boolean; merchantId: string | null; sandbox: boolean; siteUrl: string | null };
  admin: { enabled: boolean; passwordHash: string | null; sessionSecret: string | null };
  downloadSecret: string | null;
  database: { configured: boolean };
  storage: { provider: StorageProviderId; directory: string | null; configured: boolean };
  warnings: string[];
}

function readEnv(name: string): string | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const value = raw.trim();
  return value.length > 0 ? value : undefined;
}

export function isValidPasswordHash(hash: string | undefined | null): hash is string {
  return typeof hash === 'string' &&
    /^scrypt\$\d+\$\d+\$\d+\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/.test(hash);
}

let ephemeralDownloadSecret: string | null = null;
function getEphemeralDownloadSecret(): string {
  ephemeralDownloadSecret ??= randomBytes(32).toString('base64url');
  return ephemeralDownloadSecret;
}
export function resetConfigCache(): void { ephemeralDownloadSecret = null; }

function resolveStorage(): AppConfig['storage'] {
  const requested = (readEnv('PRIVATE_STORAGE_PROVIDER') ?? 'none').toLowerCase();
  const directory = readEnv('PRIVATE_STORAGE_DIR');
  if (requested !== 'none' && requested !== 'local') return { provider: 'none', directory: null, configured: false };
  if (requested === 'none' || !directory) return { provider: 'none', directory: null, configured: false };
  const resolved = path.resolve(/* turbopackIgnore: true */ process.cwd(), directory);
  const publicDir = path.resolve(process.cwd(), 'public');
  if (resolved === publicDir || resolved.startsWith(`${publicDir}${path.sep}`)) {
    return { provider: 'none', directory: null, configured: false };
  }
  return { provider: 'local', directory: resolved, configured: true };
}

function resolveSiteUrl(isProduction: boolean): string | null {
  const raw = readEnv('NEXT_PUBLIC_SITE_URL');
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (isProduction && (url.protocol !== 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname.endsWith('.invalid'))) return null;
    return url.origin;
  } catch { return null; }
}

export function getConfig(): AppConfig {
  const isProduction = process.env.NODE_ENV === 'production';
  const warnings: string[] = [];
  const demoFlag = readEnv('DEMO_PAYMENTS_ENABLED') === 'true';
  if (demoFlag && isProduction) warnings.push('DEMO_PAYMENTS_ENABLED is ignored in production.');
  const demoPaymentsEnabled = demoFlag && !isProduction;
  const requestedProvider = (readEnv('PAYMENT_PROVIDER') ?? 'none').toLowerCase();
  const merchantId = readEnv('ZARINPAL_MERCHANT_ID') ?? null;
  const sandbox = readEnv('ZARINPAL_SANDBOX') === 'true';
  const siteUrl = resolveSiteUrl(isProduction);
  const validMerchant = !!merchantId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(merchantId);
  const zarinpalConfigured = requestedProvider === 'zarinpal' && validMerchant && !!siteUrl && !(isProduction && sandbox);
  const livePaymentsEnabled = isProduction &&
    readEnv('ENABLE_LIVE_PAYMENTS') === 'true' &&
    zarinpalConfigured &&
    !sandbox;

  if (requestedProvider !== 'none' && requestedProvider !== 'mock' && requestedProvider !== 'zarinpal') {
    warnings.push(`Unsupported PAYMENT_PROVIDER "${requestedProvider}" was ignored.`);
  }
  if (requestedProvider === 'zarinpal' && !zarinpalConfigured) {
    warnings.push('ZarinPal is not configured: provide a valid merchant id and NEXT_PUBLIC_SITE_URL (HTTPS in production); sandbox is forbidden in production.');
  }
  if (requestedProvider === 'zarinpal' && zarinpalConfigured && !sandbox && !livePaymentsEnabled) {
    warnings.push('Live payments are disabled until ENABLE_LIVE_PAYMENTS=true is explicitly set in production.');
  }
  if (sandbox && isProduction) warnings.push('ZARINPAL_SANDBOX is enabled in production and has been blocked.');
  const paymentProvider = demoPaymentsEnabled && requestedProvider === 'mock'
    ? 'mock'
    : zarinpalConfigured && ((sandbox && !isProduction) || livePaymentsEnabled)
      ? 'zarinpal'
      : 'none';

  const passwordHash = readEnv('ADMIN_PASSWORD_HASH') ?? null;
  const sessionSecret = readEnv('ADMIN_SESSION_SECRET') ?? null;
  if (passwordHash && !isValidPasswordHash(passwordHash)) warnings.push('ADMIN_PASSWORD_HASH is malformed; admin access stays disabled.');
  if (sessionSecret && sessionSecret.length < MIN_SECRET_LENGTH) warnings.push(`ADMIN_SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters; admin access stays disabled.`);
  const adminEnabled = isValidPasswordHash(passwordHash) && typeof sessionSecret === 'string' && sessionSecret.length >= MIN_SECRET_LENGTH;

  let downloadSecret = readEnv('DOWNLOAD_SIGNING_SECRET') ?? null;
  if (downloadSecret && downloadSecret.length < MIN_SECRET_LENGTH) {
    warnings.push(`DOWNLOAD_SIGNING_SECRET must be at least ${MIN_SECRET_LENGTH} characters; downloads stay disabled.`);
    downloadSecret = null;
  }
  if (!downloadSecret) {
    if (isProduction) warnings.push('DOWNLOAD_SIGNING_SECRET is missing; downloads are disabled in production.');
    else { downloadSecret = getEphemeralDownloadSecret(); warnings.push('DOWNLOAD_SIGNING_SECRET is not set; using an ephemeral development secret. Links stop working after a restart.'); }
  }

  const databaseConfigured = isDatabaseConfigured();
  if (!databaseConfigured) warnings.push('DATABASE_URL is missing; catalogue, checkout, orders, admin and downloads are disabled.');
  const storage = resolveStorage();
  if (!storage.configured) warnings.push('Private file storage is not configured; only demo text delivery is available.');

  return {
    isProduction, demoPaymentsEnabled, paymentProvider, livePaymentsEnabled,
    zarinpal: { configured: zarinpalConfigured, merchantId: zarinpalConfigured ? merchantId : null, sandbox, siteUrl },
    admin: { enabled: adminEnabled, passwordHash: adminEnabled ? passwordHash : null, sessionSecret: adminEnabled ? sessionSecret : null },
    downloadSecret, database: { configured: databaseConfigured }, storage, warnings,
  };
}
