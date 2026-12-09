import { right } from '../../../../../shared/either.js';
import type { FileStorage } from '../../../application/usecases/file-storage.js';

/** Fake of the object storage, for the unit tests. */
export class InMemoryFileStorage implements FileStorage {
  readonly files = new Map<string, { content: string; contentType: string }>();

  async put(key: string, content: string, contentType: string) {
    this.files.set(key, { content, contentType });
    return right();
  }

  async read(key: string) {
    return right(this.files.get(key)?.content ?? null);
  }

  async delete(keys: readonly string[]) {
    keys.forEach((key) => this.files.delete(key));
    return right();
  }
}
