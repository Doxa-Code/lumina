import { DeleteObjectsCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { left, right } from '../../../../../shared/either.js';
import { type FileStorage, FileStorageUnavailableError } from '../../../application/usecases/file-storage.js';
import type { StorageSettings } from '../env/support-center-env.js';

/** The object storage over the S3 API: the same code serves MinIO, AWS S3, R2 or Spaces. */
export class S3FileStorage implements FileStorage {
  private readonly client: S3Client;

  constructor(private readonly settings: StorageSettings) {
    this.client = new S3Client({
      endpoint: settings.endpoint,
      region: settings.region,
      forcePathStyle: settings.forcePathStyle,
      credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
    });
  }

  async put(key: string, content: string, contentType: string) {
    try {
      await this.client.send(new PutObjectCommand({ Bucket: this.settings.bucket, Key: key, Body: content, ContentType: contentType }));
      return right();
    } catch (cause) {
      return left(unavailable(cause));
    }
  }

  async read(key: string) {
    try {
      const object = await this.client.send(new GetObjectCommand({ Bucket: this.settings.bucket, Key: key }));
      return right((await object.Body?.transformToString()) ?? null);
    } catch (cause) {
      if (cause instanceof NoSuchKey) return right(null);
      return left(unavailable(cause));
    }
  }

  async delete(keys: readonly string[]) {
    if (keys.length === 0) return right();
    try {
      await this.client.send(
        new DeleteObjectsCommand({ Bucket: this.settings.bucket, Delete: { Objects: keys.map((key) => ({ Key: key })), Quiet: true } }),
      );
      return right();
    } catch (cause) {
      return left(unavailable(cause));
    }
  }
}

const unavailable = (cause: unknown) => new FileStorageUnavailableError(cause instanceof Error ? cause.message : String(cause));
