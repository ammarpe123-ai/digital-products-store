export class StorageNotConfiguredError extends Error {
  readonly code = 'STORAGE_NOT_CONFIGURED';

  constructor() {
    super('Private file storage is not configured.');
    this.name = 'StorageNotConfiguredError';
  }
}

export class StoredFileNotFoundError extends Error {
  readonly code = 'FILE_NOT_FOUND';

  constructor() {
    super('The requested file is not available.');
    this.name = 'StoredFileNotFoundError';
  }
}

export interface PrivateStorageAdapter {
  readonly id: string;
  /** Returns the file bytes for a private key. Never returns a URL or path. */
  read(key: string): Promise<Uint8Array>;
}
