import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { FileStorage, FileStorageUnavailableError } from '../../../../kernel/application/usecases/file-storage.js';
import type { SessionRecording } from '../dto/browser-dto.js';
import type { RecordingChunkRepository } from './browser-ports.js';

/** About an hour of an active session; a longer one is shown from its start. */
const MAX_CHUNKS = 720;

/** The recording of a browser session, to replay what the end user saw. */
export class GetSessionRecording {
  constructor(
    private readonly chunks: RecordingChunkRepository,
    private readonly storage: FileStorage,
  ) {}

  async execute(input: { projectId: string; sessionId: string }): Promise<Either<FileStorageUnavailableError, SessionRecording>> {
    const chunks = await this.chunks.listBySession(input.projectId, input.sessionId, MAX_CHUNKS + 1);
    const events: unknown[] = [];
    for (const chunk of chunks.slice(0, MAX_CHUNKS)) {
      const content = await this.storage.read(chunk.snapshot().objectKey);
      if (isLeft(content)) return content;
      if (content.value === null) continue;
      const parsed: unknown = JSON.parse(content.value);
      if (Array.isArray(parsed)) events.push(...parsed);
    }
    return right({ sessionId: input.sessionId, events, truncated: chunks.length > MAX_CHUNKS });
  }
}
