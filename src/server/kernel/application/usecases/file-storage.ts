import { ExternalServiceError } from '../../../../shared/app-error.js';
import type { Either } from '../../../../shared/either.js';

/** The object storage is not configured or did not answer. */
export class FileStorageUnavailableError extends ExternalServiceError<'FILE_STORAGE_UNAVAILABLE'> {
  constructor(reason: string) {
    super('FILE_STORAGE_UNAVAILABLE', `The file storage is unavailable: ${reason}`);
  }
}

/** Files that do not belong in the database (source maps, session recordings), kept by key. */
export interface FileStorage {
  put(key: string, content: string, contentType: string): Promise<Either<FileStorageUnavailableError, void>>;
  /** The text of the file, or null when there is none with the key. */
  read(key: string): Promise<Either<FileStorageUnavailableError, string | null>>;
  delete(keys: readonly string[]): Promise<Either<FileStorageUnavailableError, void>>;
}
