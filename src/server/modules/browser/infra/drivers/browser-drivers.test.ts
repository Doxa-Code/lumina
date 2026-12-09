import express from 'express';
import { describe, expect, it } from 'vitest';
import { InMemoryFileStorage } from '../../../../kernel/infra/drivers/storage/in-memory-file-storage.js';
import { UnavailableFileStorage } from '../../../../kernel/infra/drivers/storage/unavailable-file-storage.js';
import { callProcedure } from '../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../kernel/infra/drivers/trpc/trpc.js';
import type { FileStorage } from '../../../../kernel/application/usecases/file-storage.js';
import type { RecordingChunk } from '../../domain/recording-chunk.js';
import type { SourceMapUpload } from '../../domain/source-map-upload.js';
import { GetSessionRecording } from '../../application/usecases/get-session-recording.js';
import { ListSourceMaps } from '../../application/usecases/list-source-maps.js';
import { StoreRecordingChunk } from '../../application/usecases/store-recording-chunk.js';
import { SymbolicateStack } from '../../application/usecases/symbolicate-stack.js';
import { UploadSourceMap } from '../../application/usecases/upload-source-map.js';
import { createBrowserHttpRouter } from './http/browser-http-router.js';
import { SourceMapJsReader } from './source-map/source-map-js-reader.js';
import { createBrowserRouter } from './trpc/browser-router.js';

const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const clock = { now: () => new Date('2026-12-08T12:00:00Z') };

function setup(storage: FileStorage = new InMemoryFileStorage()) {
  const uploads: SourceMapUpload[] = [];
  const chunks: RecordingChunk[] = [];
  let next = 0;
  const ids = { next: () => `id${++next}` };
  const sourceMaps = {
    findForFile: async (_projectId: string, release: string, path: string) =>
      uploads.find((upload) => upload.snapshot().release === release && upload.snapshot().fileUrl === path) ?? null,
    save: async (upload: SourceMapUpload) => {
      uploads.push(upload);
    },
    list: async () => uploads,
  };
  const recordingChunks = {
    save: async (chunk: RecordingChunk) => {
      chunks.push(chunk);
    },
    listBySession: async () => chunks,
  };
  const http = createBrowserHttpRouter(
    { uploadSourceMap: new UploadSourceMap(sourceMaps, storage, ids, clock), storeRecordingChunk: new StoreRecordingChunk(recordingChunks, storage, ids, clock) },
    (_req, res, nextHandler) => {
      res.locals.apiKeyProjectId = PROJECT;
      nextHandler();
    },
  );
  const trpc = router({
    browser: createBrowserRouter({
      getSessionRecording: new GetSessionRecording(recordingChunks, storage),
      listSourceMaps: new ListSourceMaps(sourceMaps),
      symbolicateStack: new SymbolicateStack(sourceMaps, storage, new SourceMapJsReader()),
    }),
  });
  return { http, trpc };
}

async function post(app: express.Router, path: string, body: unknown) {
  const server = express().use(express.json()).use(app).listen(0);
  const port = (server.address() as { port: number }).port;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  server.close();
  return { status: response.status, body: await response.json() };
}

describe('browser endpoints', () => {
  it('stores a recording chunk sent by the SDK and replays it through browser.recording', async () => {
    const { http, trpc } = setup();
    const events = [{ type: 4, timestamp: 1000, data: { href: 'https://shop.com' } }];

    expect(await post(http, '/v1/recordings', { sessionId: 's-1', sequence: 0, events })).toEqual({ status: 202, body: { eventCount: 1 } });
    const recording = await callProcedure(trpc, 'browser.recording', { sessionId: 's-1' });
    expect(recording.data).toEqual({ sessionId: 's-1', events, truncated: false });
  });

  it('uploads a source map, given as JSON, and symbolicates a stack with it', async () => {
    const { http, trpc } = setup();
    const sourceMap = { version: 3, file: 'app.js', sources: ['src/pay.ts'], names: ['charge'], mappings: 'AAAAA' };

    const uploaded = await post(http, '/v1/sourcemaps', { release: '1.0.0', fileUrl: 'https://shop.com/app.js', sourceMap });
    const answer = await callProcedure(trpc, 'browser.symbolicate', { release: '1.0.0', stack: 'Error\n    at x (https://shop.com/app.js:1:1)' });

    expect(uploaded).toMatchObject({ status: 201, body: { fileUrl: '/app.js' } });
    expect(answer.data).toMatchObject({ symbolicatedCount: 1, frames: [{ original: { fileUrl: 'src/pay.ts', line: 1, column: 1, functionName: 'charge' } }] });
  });

  it('answers 400 for a body without events and 502 when the object storage is not configured', async () => {
    expect((await post(setup().http, '/v1/recordings', { sessionId: 's-1', sequence: 0 })).status).toBe(400);
    const unavailable = await post(setup(new UnavailableFileStorage()).http, '/v1/recordings', { sessionId: 's-1', sequence: 0, events: [{ timestamp: 1 }] });
    expect(unavailable).toMatchObject({ status: 502, body: { code: 'FILE_STORAGE_UNAVAILABLE' } });
  });
});
