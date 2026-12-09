import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RecordingChunk } from '../../domain/recording-chunk.js';
import { SourceMapUpload } from '../../domain/source-map-upload.js';
import { DrizzleRecordingChunkRepository, DrizzleSourceMapRepository } from './drizzle-browser-repositories.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_browser';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const AT = new Date('2026-12-08T12:00:00Z');
const id = (n: number) => `6f1d2c3b-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['source_maps', 'session_recording_chunks']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.source_maps, ${TEST_SCHEMA}.session_recording_chunks`);
});

describe('DrizzleSourceMapRepository', () => {
  it('finds the map of a file of a release and updates it when uploaded again', async () => {
    const repository = new DrizzleSourceMapRepository(drizzle(sql));
    const upload = SourceMapUpload.restore({ id: id(1), projectId: PROJECT, release: '1.0.0', fileUrl: '/assets/app.js', objectKey: 'k1', sizeBytes: 10, uploadedAt: AT });
    await repository.save(upload);
    await repository.save(SourceMapUpload.restore({ ...upload.snapshot(), sizeBytes: 20 }));

    expect((await repository.findForFile(PROJECT, '1.0.0', '/assets/app.js'))?.snapshot()).toMatchObject({ id: id(1), sizeBytes: 20 });
    expect(await repository.findForFile(PROJECT, '1.0.1', '/assets/app.js')).toBeNull();
    expect(await repository.list(PROJECT, 10)).toHaveLength(1);
  });
});

describe('DrizzleRecordingChunkRepository', () => {
  it('lists the chunks of a session by sequence and ignores a sequence received twice', async () => {
    const repository = new DrizzleRecordingChunkRepository(drizzle(sql));
    const chunk = (n: number, sequence: number) =>
      RecordingChunk.restore({ id: id(n), projectId: PROJECT, sessionId: 's-1', sequence, objectKey: `k${sequence}`, eventCount: 1, sizeBytes: 5, startedAt: AT, endedAt: AT, receivedAt: AT });
    await repository.save(chunk(1, 1));
    await repository.save(chunk(2, 0));
    await repository.save(chunk(3, 0));

    expect((await repository.listBySession(PROJECT, 's-1', 10)).map((saved) => saved.snapshot().id)).toEqual([id(2), id(1)]);
  });
});
