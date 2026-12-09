import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadSupportCenterEnv } from '../env/support-center-env.js';
import { S3FileStorage } from './s3-file-storage.js';

/** Against the bucket of the S3_* variables (the MinIO of development), under a prefix of its own that it removes. */
describe('S3FileStorage', () => {
  it('keeps a file, reads it back, and reads null once it is deleted', async () => {
    const env = loadSupportCenterEnv(process.env);
    const settings = env.ok ? env.value.storage : null;
    expect(settings, 'S3_* must be set to run this test (see .env.example)').toBeTruthy();
    const storage = new S3FileStorage(settings!);
    const key = `integration-tests/${randomUUID()}.json`;

    expect((await storage.put(key, '{"ok":true}', 'application/json')).ok).toBe(true);
    expect(await storage.read(key)).toEqual({ ok: true, value: '{"ok":true}' });
    expect((await storage.delete([key])).ok).toBe(true);
    expect(await storage.read(key)).toEqual({ ok: true, value: null });
  });
});
