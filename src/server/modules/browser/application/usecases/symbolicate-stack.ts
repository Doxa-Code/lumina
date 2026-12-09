import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { FileStorage, FileStorageUnavailableError } from '../../../../kernel/application/usecases/file-storage.js';
import { scriptPathOf } from '../../domain/source-map-upload.js';
import { parseStackTrace } from '../../domain/stack-trace.js';
import type { SymbolicatedFrame, SymbolicatedStack, SymbolicateStackInput } from '../dto/browser-dto.js';
import type { SourceMapReader, SourceMapRepository } from './browser-ports.js';

/** Frames past this many are left as they are: the top of the stack is what explains an error. */
const MAX_FRAMES = 50;

/** Turns a minified browser stack trace back into the original files, lines and functions. */
export class SymbolicateStack {
  constructor(
    private readonly sourceMaps: SourceMapRepository,
    private readonly storage: FileStorage,
    private readonly reader: SourceMapReader,
  ) {}

  async execute(input: SymbolicateStackInput): Promise<Either<FileStorageUnavailableError, SymbolicatedStack>> {
    const frames = parseStackTrace(input.stack).slice(0, MAX_FRAMES);
    const mapsByPath = new Map<string, string | null>();
    for (const path of new Set(frames.map((frame) => scriptPathOf(frame.fileUrl)))) {
      const upload = await this.sourceMaps.findForFile(input.projectId, input.release, path);
      if (!upload) {
        mapsByPath.set(path, null);
        continue;
      }
      const content = await this.storage.read(upload.snapshot().objectKey);
      if (isLeft(content)) return content;
      mapsByPath.set(path, content.value);
    }

    const symbolicated: SymbolicatedFrame[] = frames.map((frame) => {
      const sourceMap = mapsByPath.get(scriptPathOf(frame.fileUrl));
      const position = sourceMap ? this.reader.originalPositionOf(sourceMap, frame.line, frame.column) : null;
      return {
        minified: frame,
        original: position ? { functionName: position.name ?? frame.functionName, fileUrl: position.source, line: position.line, column: position.column } : null,
      };
    });
    return right({ frames: symbolicated, symbolicatedCount: symbolicated.filter((frame) => frame.original).length });
  }
}
