import type { RecordingChunk } from '../../domain/recording-chunk.js';
import type { SourceMapUpload } from '../../domain/source-map-upload.js';

export interface SourceMapRepository {
  /** The map of a file path of a release, if one was uploaded. */
  findForFile(projectId: string, release: string, filePath: string): Promise<SourceMapUpload | null>;
  save(upload: SourceMapUpload): Promise<void>;
  /** The latest uploads first. */
  list(projectId: string, limit: number): Promise<SourceMapUpload[]>;
}

export interface RecordingChunkRepository {
  /** Saves the chunk; a chunk already received with the same sequence is kept and this one ignored. */
  save(chunk: RecordingChunk): Promise<void>;
  /** The chunks of a session in order of sequence. */
  listBySession(projectId: string, sessionId: string, limit: number): Promise<RecordingChunk[]>;
}

/** A position in the original source, read from a source map; line and column are 1-based. */
export interface OriginalPosition {
  source: string;
  line: number;
  column: number;
  name: string | null;
}

/** Reads source maps; a reader may keep the parsed maps it was given. */
export interface SourceMapReader {
  originalPositionOf(sourceMap: string, line: number, column: number): OriginalPosition | null;
}
