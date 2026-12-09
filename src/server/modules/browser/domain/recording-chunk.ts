import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export class InvalidSessionRecordingError extends ValidationError<'SESSION_RECORDING_INVALID'> {
  constructor(field: 'sessionId' | 'sequence' | 'events') {
    super('SESSION_RECORDING_INVALID', `The session recording ${field} is invalid.`, { field });
  }
}

export const MAX_CHUNK_EVENTS = 5000;
export const MAX_CHUNK_BYTES = 5 * 1024 * 1024;
const SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/;

export interface RecordingChunkSnapshot {
  id: string;
  projectId: string;
  sessionId: string;
  sequence: number;
  objectKey: string;
  eventCount: number;
  sizeBytes: number;
  startedAt: Date;
  endedAt: Date;
  receivedAt: Date;
}

export interface RecordingChunkInput {
  id: string;
  projectId: string;
  sessionId: string;
  sequence: number;
  /** The recorded events, each with its moment in epoch milliseconds. */
  events: ReadonlyArray<{ timestamp: number }>;
  sizeBytes: number;
  receivedAt: Date;
}

/** A piece of the recording of a browser session, sent by the SDK every few seconds, in order. */
export class RecordingChunk {
  private constructor(private readonly props: RecordingChunkSnapshot) {}

  static create(input: RecordingChunkInput, objectKey: string): Either<InvalidSessionRecordingError, RecordingChunk> {
    if (!SESSION_ID.test(input.sessionId)) return left(new InvalidSessionRecordingError('sessionId'));
    if (!Number.isInteger(input.sequence) || input.sequence < 0 || input.sequence > 100_000) return left(new InvalidSessionRecordingError('sequence'));
    const moments = input.events.map((event) => event.timestamp);
    if (
      moments.length === 0 ||
      moments.length > MAX_CHUNK_EVENTS ||
      input.sizeBytes > MAX_CHUNK_BYTES ||
      moments.some((moment) => !Number.isFinite(moment) || moment <= 0)
    ) {
      return left(new InvalidSessionRecordingError('events'));
    }
    return right(
      new RecordingChunk({
        id: input.id,
        projectId: input.projectId,
        sessionId: input.sessionId,
        sequence: input.sequence,
        objectKey,
        eventCount: moments.length,
        sizeBytes: input.sizeBytes,
        startedAt: new Date(Math.min(...moments)),
        endedAt: new Date(Math.max(...moments)),
        receivedAt: input.receivedAt,
      }),
    );
  }

  static restore(snapshot: RecordingChunkSnapshot): RecordingChunk {
    return new RecordingChunk({ ...snapshot });
  }

  snapshot(): RecordingChunkSnapshot {
    return { ...this.props };
  }
}

/** Where the events of a chunk are kept in the object storage. */
export const recordingChunkKey = (projectId: string, sessionId: string, sequence: number) =>
  `recordings/${projectId}/${sessionId}/${String(sequence).padStart(6, '0')}.json`;
