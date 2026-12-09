import type { SourceMapUploadSnapshot } from '../../domain/source-map-upload.js';
import type { StackFrame } from '../../domain/stack-trace.js';

export interface UploadSourceMapInput {
  projectId: string;
  release: string;
  fileUrl: string;
  content: string;
}

export type SourceMapOutput = SourceMapUploadSnapshot;

export interface SymbolicateStackInput {
  projectId: string;
  release: string;
  stack: string;
}

/** A frame of the minified stack and, when a map of its file was uploaded, where it is in the original source. */
export interface SymbolicatedFrame {
  minified: StackFrame;
  original: StackFrame | null;
}

export interface SymbolicatedStack {
  frames: SymbolicatedFrame[];
  /** How many frames were found in an uploaded map. */
  symbolicatedCount: number;
}

export interface StoreRecordingChunkInput {
  projectId: string;
  sessionId: string;
  sequence: number;
  events: ReadonlyArray<{ timestamp: number }>;
}

export interface SessionRecording {
  sessionId: string;
  /** The rrweb events of the session, in order; empty when it was not recorded. */
  events: unknown[];
  /** True when the recording was longer than what one view reads. */
  truncated: boolean;
}
