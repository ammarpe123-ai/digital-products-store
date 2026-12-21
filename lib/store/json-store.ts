import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { AuditEntry, Order, ProductOverride } from '@/lib/types';

export interface DbShape {
  schemaVersion: 1;
  productOverrides: Record<string, ProductOverride>;
  orders: Order[];
  auditLog: AuditEntry[];
}

export function createEmptyDb(): DbShape {
  return { schemaVersion: 1, productOverrides: {}, orders: [], auditLog: [] };
}

function dbFile(dataDir: string): string {
  return path.join(dataDir, 'store.json');
}

function normalizeDb(value: unknown): DbShape {
  if (typeof value !== 'object' || value === null) {
    throw new Error('DATA_STORE_INVALID');
  }
  const record = value as Record<string, unknown>;
  if (
    record.schemaVersion !== 1 ||
    typeof record.productOverrides !== 'object' ||
    record.productOverrides === null ||
    !Array.isArray(record.orders) ||
    !Array.isArray(record.auditLog)
  ) {
    throw new Error('DATA_STORE_INVALID');
  }
  return {
    schemaVersion: 1,
    productOverrides: record.productOverrides as Record<string, ProductOverride>,
    orders: record.orders as Order[],
    auditLog: record.auditLog as AuditEntry[],
  };
}

export async function readDb(dataDir: string): Promise<DbShape> {
  try {
    const raw = await fs.readFile(dbFile(dataDir), 'utf8');
    return normalizeDb(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return createEmptyDb();
    }
    throw new Error('DATA_STORE_UNAVAILABLE', { cause: error });
  }
}

async function writeDb(dataDir: string, db: DbShape): Promise<void> {
  await fs.mkdir(dataDir, { recursive: true, mode: 0o700 });
  const target = dbFile(dataDir);
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(temp, `${JSON.stringify(db, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(temp, target);
}

const locks = new Map<string, Promise<unknown>>();

function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(key) ?? Promise.resolve();
  const run = previous.then(task, task);
  locks.set(
    key,
    run.catch(() => undefined),
  );
  return run;
}

/**
 * Serialized read-modify-write for a single process. This is intentionally
 * simple: it does not provide cross-process or multi-instance safety.
 */
export async function updateDb<T>(
  dataDir: string,
  mutate: (db: DbShape) => Promise<{ db: DbShape; result: T }> | { db: DbShape; result: T },
): Promise<T> {
  const key = path.resolve(dataDir);
  return withLock(key, async () => {
    const current = await readDb(dataDir);
    const outcome = await mutate(structuredClone(current));
    await writeDb(dataDir, outcome.db);
    return outcome.result;
  });
}
