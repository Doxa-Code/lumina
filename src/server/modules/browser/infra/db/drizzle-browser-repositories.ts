import { and, asc, desc, eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { RecordingChunkRepository, SourceMapRepository } from '../../application/usecases/browser-ports.js';
import { RecordingChunk } from '../../domain/recording-chunk.js';
import { SourceMapUpload } from '../../domain/source-map-upload.js';
import { sessionRecordingChunks, sourceMaps } from './schema.js';

export class DrizzleSourceMapRepository implements SourceMapRepository {
  constructor(private readonly database: Database) {}

  async findForFile(projectId: string, release: string, filePath: string): Promise<SourceMapUpload | null> {
    const [row] = await this.database
      .select()
      .from(sourceMaps)
      .where(and(eq(sourceMaps.projectId, projectId), eq(sourceMaps.release, release), eq(sourceMaps.fileUrl, filePath)))
      .limit(1);
    return row ? SourceMapUpload.restore(row) : null;
  }

  async save(upload: SourceMapUpload): Promise<void> {
    const snapshot = upload.snapshot();
    await this.database
      .insert(sourceMaps)
      .values(snapshot)
      .onConflictDoUpdate({ target: sourceMaps.id, set: { sizeBytes: snapshot.sizeBytes, uploadedAt: snapshot.uploadedAt } });
  }

  async list(projectId: string, limit: number): Promise<SourceMapUpload[]> {
    const rows = await this.database.select().from(sourceMaps).where(eq(sourceMaps.projectId, projectId)).orderBy(desc(sourceMaps.uploadedAt)).limit(limit);
    return rows.map((row) => SourceMapUpload.restore(row));
  }
}

export class DrizzleRecordingChunkRepository implements RecordingChunkRepository {
  constructor(private readonly database: Database) {}

  async save(chunk: RecordingChunk): Promise<void> {
    await this.database.insert(sessionRecordingChunks).values(chunk.snapshot()).onConflictDoNothing();
  }

  async listBySession(projectId: string, sessionId: string, limit: number): Promise<RecordingChunk[]> {
    const rows = await this.database
      .select()
      .from(sessionRecordingChunks)
      .where(and(eq(sessionRecordingChunks.projectId, projectId), eq(sessionRecordingChunks.sessionId, sessionId)))
      .orderBy(asc(sessionRecordingChunks.sequence))
      .limit(limit);
    return rows.map((row) => RecordingChunk.restore(row));
  }
}
