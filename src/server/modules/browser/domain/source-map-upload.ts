import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export class InvalidSourceMapError extends ValidationError<'SOURCE_MAP_INVALID'> {
  constructor(field: 'release' | 'fileUrl' | 'sourceMap') {
    super('SOURCE_MAP_INVALID', `The source map ${field} is invalid.`, { field });
  }
}

/** Larger maps are refused: they would not fit the memory of a symbolication. */
export const MAX_SOURCE_MAP_BYTES = 20 * 1024 * 1024;

export interface SourceMapUploadSnapshot {
  id: string;
  projectId: string;
  release: string;
  /** The minified file the map belongs to, as the browser loads it, without query or fragment. */
  fileUrl: string;
  objectKey: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface SourceMapUploadInput {
  id: string;
  projectId: string;
  release: string;
  fileUrl: string;
  content: string;
  uploadedAt: Date;
}

/** The path of a script URL, which is what a stack frame and an uploaded map are matched by. */
export function scriptPathOf(url: string): string {
  const withoutSuffix = url.split(/[?#]/)[0] ?? '';
  const match = /^[a-z][a-z0-9+.-]*:\/\/[^/]*(\/.*)?$/i.exec(withoutSuffix);
  if (match) return match[1] ?? '/';
  return withoutSuffix.startsWith('/') ? withoutSuffix : `/${withoutSuffix}`;
}

/** The map of one minified file of one release (a service.version of the browser application). */
export class SourceMapUpload {
  private constructor(private readonly props: SourceMapUploadSnapshot) {}

  static create(input: SourceMapUploadInput, objectKeyOf: (id: string) => string): Either<InvalidSourceMapError, SourceMapUpload> {
    const release = input.release.trim();
    const fileUrl = input.fileUrl.trim();
    if (release.length === 0 || release.length > 100) return left(new InvalidSourceMapError('release'));
    if (fileUrl.length === 0 || fileUrl.length > 2000) return left(new InvalidSourceMapError('fileUrl'));
    const sizeBytes = new TextEncoder().encode(input.content).length;
    if (sizeBytes > MAX_SOURCE_MAP_BYTES || !looksLikeSourceMap(input.content)) return left(new InvalidSourceMapError('sourceMap'));
    return right(
      new SourceMapUpload({
        id: input.id,
        projectId: input.projectId,
        release,
        fileUrl: scriptPathOf(fileUrl),
        objectKey: objectKeyOf(input.id),
        sizeBytes,
        uploadedAt: input.uploadedAt,
      }),
    );
  }

  static restore(snapshot: SourceMapUploadSnapshot): SourceMapUpload {
    return new SourceMapUpload({ ...snapshot });
  }

  /** An upload for the same file of the same release replaces the map kept before, under its key. */
  replacing(previous: SourceMapUpload): SourceMapUpload {
    return new SourceMapUpload({ ...this.props, id: previous.props.id, objectKey: previous.props.objectKey });
  }

  snapshot(): SourceMapUploadSnapshot {
    return { ...this.props };
  }
}

/** A source map v3: JSON with version 3 and a mappings string. */
function looksLikeSourceMap(content: string): boolean {
  const parsed: unknown = (() => {
    try {
      return JSON.parse(content);
    } catch {
      return null;
    }
  })();
  if (typeof parsed !== 'object' || parsed === null) return false;
  const map = parsed as { version?: unknown; mappings?: unknown };
  return map.version === 3 && typeof map.mappings === 'string';
}
