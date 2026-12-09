import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { FileStorage, FileStorageUnavailableError } from '../../../../kernel/application/usecases/file-storage.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { type InvalidSessionRecordingError, RecordingChunk, recordingChunkKey } from '../../domain/recording-chunk.js';
import type { StoreRecordingChunkInput } from '../dto/browser-dto.js';
import type { RecordingChunkRepository } from './browser-ports.js';

/** Keeps a piece of the recording the browser SDK sent: the events in the object storage, the index in the database. */
export class StoreRecordingChunk {
  constructor(
    private readonly chunks: RecordingChunkRepository,
    private readonly storage: FileStorage,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: StoreRecordingChunkInput): Promise<Either<InvalidSessionRecordingError | FileStorageUnavailableError, { eventCount: number }>> {
    const content = JSON.stringify(input.events);
    const created = RecordingChunk.create(
      { ...input, id: this.ids.next(), sizeBytes: new TextEncoder().encode(content).length, receivedAt: this.clock.now() },
      recordingChunkKey(input.projectId, input.sessionId, input.sequence),
    );
    if (isLeft(created)) return created;
    const chunk = created.value.snapshot();
    const stored = await this.storage.put(chunk.objectKey, content, 'application/json');
    if (isLeft(stored)) return stored;
    await this.chunks.save(created.value);
    return right({ eventCount: chunk.eventCount });
  }
}
