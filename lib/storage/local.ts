import { promises as fs } from 'node:fs';
import path from 'node:path';
import { StoredFileNotFoundError, type PrivateStorageAdapter } from '@/lib/storage/types';

const MAX_FILE_BYTES = 128 * 1024 * 1024;

/**
 * Development / single-server adapter. Files live outside `public/`, are read
 * through the application, and the resolved path is checked against the base
 * directory so a key can never escape it.
 */
export class LocalPrivateStorage implements PrivateStorageAdapter {
  readonly id = 'local';

  constructor(private readonly baseDir: string) {}

  async read(key: string): Promise<Uint8Array> {
    if (typeof key !== 'string' || key.length === 0 || key.includes('\0')) {
      throw new StoredFileNotFoundError();
    }

    const base = path.resolve(this.baseDir);
    const target = path.resolve(base, key);
    if (!target.startsWith(`${base}${path.sep}`)) {
      throw new StoredFileNotFoundError();
    }

    let stat;
    try {
      stat = await fs.stat(target);
    } catch {
      throw new StoredFileNotFoundError();
    }
    if (!stat.isFile() || stat.size > MAX_FILE_BYTES) {
      throw new StoredFileNotFoundError();
    }

    return fs.readFile(target);
  }
}
