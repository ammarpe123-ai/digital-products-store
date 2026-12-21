import type { AppConfig } from '@/lib/config';
import { LocalPrivateStorage } from '@/lib/storage/local';
import { StorageNotConfiguredError, type PrivateStorageAdapter } from '@/lib/storage/types';

export * from '@/lib/storage/types';

class UnconfiguredPrivateStorage implements PrivateStorageAdapter {
  readonly id = 'none';

  async read(_key: string): Promise<Uint8Array> {
    throw new StorageNotConfiguredError();
  }
}

/**
 * Resolves the configured private storage adapter. With no configuration the
 * result fails closed: no real file can be read, so only demo delivery works.
 */
export function getPrivateStorage(config: AppConfig): PrivateStorageAdapter {
  if (config.storage.provider === 'local' && config.storage.directory) {
    return new LocalPrivateStorage(config.storage.directory);
  }
  return new UnconfiguredPrivateStorage();
}
