import { left } from '../../../../../shared/either.js';
import { type FileStorage, FileStorageUnavailableError } from '../../../application/usecases/file-storage.js';

/** Stands for the object storage while the S3_* variables are not set: every operation says so. */
export class UnavailableFileStorage implements FileStorage {
  private readonly error = new FileStorageUnavailableError('the S3_* variables are not set');

  async put() {
    return left(this.error);
  }

  async read() {
    return left(this.error);
  }

  async delete() {
    return left(this.error);
  }
}
