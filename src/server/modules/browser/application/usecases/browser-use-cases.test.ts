import { describe, expect, it } from 'vitest';
import { right } from '../../../../../shared/either.js';
import type { FileStorage } from '../../../../kernel/application/usecases/file-storage.js';
import type { RecordingChunk } from '../../domain/recording-chunk.js';
import type { SourceMapUpload } from '../../domain/source-map-upload.js';
import type { RecordingChunkRepository, SourceMapReader, SourceMapRepository } from './browser-ports.js';
import { GetSessionRecording } from './get-session-recording.js';
import { StoreRecordingChunk } from './store-recording-chunk.js';
import { SymbolicateStack } from './symbolicate-stack.js';
import { UploadSourceMap } from './upload-source-map.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => NOW };
const MAP = JSON.stringify({ version: 3, sources: ['src/pay.ts'], names: [], mappings: 'AAAA' });

const ids = () => {
  let next = 0;
  return { next: () => `id${++next}` };
};

function memoryStorage() {
  const files = new Map<string, string>();
  const storage: FileStorage = {
    put: async (key, content) => {
      files.set(key, content);
      return right();
    },
    read: async (key) => right(files.get(key) ?? null),
    delete: async () => right(),
  };
  return { files, storage };
}

class MemorySourceMaps implements SourceMapRepository {
  readonly saved = new Map<string, SourceMapUpload>();
  async findForFile(projectId: string, release: string, filePath: string) {
    return [...this.saved.values()].find((upload) => {
      const snapshot = upload.snapshot();
      return snapshot.projectId === projectId && snapshot.release === release && snapshot.fileUrl === filePath;
    }) ?? null;
  }
  async save(upload: SourceMapUpload) {
    this.saved.set(upload.snapshot().id, upload);
  }
  async list() {
    return [...this.saved.values()];
  }
}

describe('UploadSourceMap', () => {
  it('keeps the map in the object storage and replaces it when the same file of the release comes again', async () => {
    const sourceMaps = new MemorySourceMaps();
    const { files, storage } = memoryStorage();
    const upload = new UploadSourceMap(sourceMaps, storage, ids(), clock);
    const input = { projectId: 'p1', release: '1.0.0', fileUrl: 'https://shop.com/assets/app.js', content: MAP };

    const first = await upload.execute(input);
    const second = await upload.execute(input);

    expect(first.ok && first.value).toMatchObject({ id: 'id1', fileUrl: '/assets/app.js', objectKey: 'source-maps/p1/id1.map' });
    expect(second.ok && second.value).toMatchObject({ id: 'id1', objectKey: 'source-maps/p1/id1.map' });
    expect(sourceMaps.saved.size).toBe(1);
    expect(files.get('source-maps/p1/id1.map')).toBe(MAP);
  });
});

describe('SymbolicateStack', () => {
  it('maps the frames of files with an uploaded map and leaves the others', async () => {
    const sourceMaps = new MemorySourceMaps();
    const { storage } = memoryStorage();
    await new UploadSourceMap(sourceMaps, storage, ids(), clock).execute({ projectId: 'p1', release: '1.0.0', fileUrl: '/assets/app.js', content: MAP });
    const reader: SourceMapReader = { originalPositionOf: (_map, line, column) => ({ source: 'src/pay.ts', line: line + 10, column, name: 'pay' }) };

    const result = await new SymbolicateStack(sourceMaps, storage, reader).execute({
      projectId: 'p1',
      release: '1.0.0',
      stack: 'Error: x\n    at a (https://shop.com/assets/app.js:1:5)\n    at b (https://shop.com/assets/vendor.js:1:9)',
    });

    expect(result.ok && result.value.symbolicatedCount).toBe(1);
    expect(result.ok && result.value.frames.map((frame) => frame.original)).toEqual([{ functionName: 'pay', fileUrl: 'src/pay.ts', line: 11, column: 5 }, null]);
  });
});

describe('session recordings', () => {
  it('stores the chunks and reads the events of the session back in order', async () => {
    const saved: RecordingChunk[] = [];
    const chunks: RecordingChunkRepository = {
      save: async (chunk) => {
        saved.push(chunk);
      },
      listBySession: async () => [...saved].sort((a, b) => a.snapshot().sequence - b.snapshot().sequence),
    };
    const { storage } = memoryStorage();
    const store = new StoreRecordingChunk(chunks, storage, ids(), clock);
    await store.execute({ projectId: 'p1', sessionId: 's-1', sequence: 1, events: [{ timestamp: 3 }] });
    await store.execute({ projectId: 'p1', sessionId: 's-1', sequence: 0, events: [{ timestamp: 1 }, { timestamp: 2 }] });

    const recording = await new GetSessionRecording(chunks, storage).execute({ projectId: 'p1', sessionId: 's-1' });

    expect(recording.ok && recording.value).toEqual({ sessionId: 's-1', events: [{ timestamp: 1 }, { timestamp: 2 }, { timestamp: 3 }], truncated: false });
  });

  it('refuses a chunk without events', async () => {
    const stored = await new StoreRecordingChunk({ save: async () => {}, listBySession: async () => [] }, memoryStorage().storage, ids(), clock).execute({
      projectId: 'p1',
      sessionId: 's-1',
      sequence: 0,
      events: [],
    });
    expect(!stored.ok && stored.error.code).toBe('SESSION_RECORDING_INVALID');
  });
});
