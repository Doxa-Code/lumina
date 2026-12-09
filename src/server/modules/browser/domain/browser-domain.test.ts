import { describe, expect, it } from 'vitest';
import { RecordingChunk, recordingChunkKey } from './recording-chunk.js';
import { SourceMapUpload, scriptPathOf } from './source-map-upload.js';
import { formatStackFrame, parseStackTrace } from './stack-trace.js';

const MAP = JSON.stringify({ version: 3, sources: ['src/app.ts'], names: [], mappings: 'AAAA' });
const AT = new Date('2026-12-08T12:00:00Z');

describe('SourceMapUpload', () => {
  const upload = (overrides: Partial<{ release: string; fileUrl: string; content: string }> = {}) =>
    SourceMapUpload.create({ id: 'm1', projectId: 'p1', release: '1.4.0', fileUrl: 'https://app.shop.com/assets/index-a1.js?v=2', content: MAP, uploadedAt: AT, ...overrides }, (id) => `source-maps/p1/${id}.map`);

  it('keeps the path of the minified file, which stack frames are matched by', () => {
    const created = upload();
    expect(created.ok && created.value.snapshot()).toMatchObject({ fileUrl: '/assets/index-a1.js', objectKey: 'source-maps/p1/m1.map', release: '1.4.0' });
  });

  it('refuses a map that is not a source map v3, and an empty release', () => {
    const notMap = upload({ content: '{"version":2}' });
    expect(!notMap.ok && notMap.error.params).toEqual({ field: 'sourceMap' });
    const noRelease = upload({ release: ' ' });
    expect(!noRelease.ok && noRelease.error.params).toEqual({ field: 'release' });
  });

  it('replaces the map uploaded before for the same file under the same key', () => {
    const before = SourceMapUpload.restore({ id: 'm0', projectId: 'p1', release: '1.4.0', fileUrl: '/a.js', objectKey: 'k0', sizeBytes: 1, uploadedAt: AT });
    const created = upload();
    expect(created.ok && created.value.replacing(before).snapshot()).toMatchObject({ id: 'm0', objectKey: 'k0' });
  });

  it('takes the path of absolute and relative script URLs', () => {
    expect(scriptPathOf('https://cdn.shop.com/js/app.js#x')).toBe('/js/app.js');
    expect(scriptPathOf('js/app.js')).toBe('/js/app.js');
  });
});

describe('parseStackTrace', () => {
  it('reads Chrome and Firefox frames and skips the message', () => {
    const frames = parseStackTrace(
      ['TypeError: x is undefined', '    at pay (https://app.shop.com/assets/index.js:1:2345)', '    at https://app.shop.com/assets/index.js:1:99', 'pay@https://app.shop.com/assets/index.js:3:10'].join('\n'),
    );
    expect(frames).toEqual([
      { functionName: 'pay', fileUrl: 'https://app.shop.com/assets/index.js', line: 1, column: 2345 },
      { functionName: null, fileUrl: 'https://app.shop.com/assets/index.js', line: 1, column: 99 },
      { functionName: 'pay', fileUrl: 'https://app.shop.com/assets/index.js', line: 3, column: 10 },
    ]);
    expect(formatStackFrame(frames[0]!)).toBe('at pay (https://app.shop.com/assets/index.js:1:2345)');
  });
});

describe('RecordingChunk', () => {
  const chunk = (overrides: Partial<{ sessionId: string; sequence: number; events: Array<{ timestamp: number }> }> = {}) =>
    RecordingChunk.create(
      { id: 'c1', projectId: 'p1', sessionId: 's-1', sequence: 0, events: [{ timestamp: 2000 }, { timestamp: 1000 }], sizeBytes: 100, receivedAt: AT, ...overrides },
      'key',
    );

  it('spans from its first to its last event', () => {
    const created = chunk();
    expect(created.ok && created.value.snapshot()).toMatchObject({ eventCount: 2, startedAt: new Date(1000), endedAt: new Date(2000) });
  });

  it('refuses a session id with other characters, a negative sequence and no events', () => {
    expect(!chunk({ sessionId: 's/1' }).ok).toBe(true);
    expect(!chunk({ sequence: -1 }).ok).toBe(true);
    const empty = chunk({ events: [] });
    expect(!empty.ok && empty.error.code).toBe('SESSION_RECORDING_INVALID');
  });

  it('keeps the chunks of a session in order in the object storage', () => {
    expect(recordingChunkKey('p1', 's-1', 7)).toBe('recordings/p1/s-1/000007.json');
  });
});
