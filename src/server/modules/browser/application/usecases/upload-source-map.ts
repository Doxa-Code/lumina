import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { FileStorage, FileStorageUnavailableError } from '../../../../kernel/application/usecases/file-storage.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { type InvalidSourceMapError, SourceMapUpload } from '../../domain/source-map-upload.js';
import type { SourceMapOutput, UploadSourceMapInput } from '../dto/browser-dto.js';
import type { SourceMapRepository } from './browser-ports.js';

/** CI uploads the map of each minified file of a release, so the stack traces of the browser read as source. */
export class UploadSourceMap {
  constructor(
    private readonly sourceMaps: SourceMapRepository,
    private readonly storage: FileStorage,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: UploadSourceMapInput): Promise<Either<InvalidSourceMapError | FileStorageUnavailableError, SourceMapOutput>> {
    const created = SourceMapUpload.create(
      { ...input, id: this.ids.next(), uploadedAt: this.clock.now() },
      (id) => `source-maps/${input.projectId}/${id}.map`,
    );
    if (isLeft(created)) return created;
    const { release, fileUrl } = created.value.snapshot();
    const previous = await this.sourceMaps.findForFile(input.projectId, release, fileUrl);
    const upload = previous ? created.value.replacing(previous) : created.value;
    const stored = await this.storage.put(upload.snapshot().objectKey, input.content, 'application/json');
    if (isLeft(stored)) return stored;
    await this.sourceMaps.save(upload);
    return right(upload.snapshot());
  }
}
