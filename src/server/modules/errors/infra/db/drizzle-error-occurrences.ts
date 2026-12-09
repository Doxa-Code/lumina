import { and, eq, gt } from 'drizzle-orm';
import { spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { ErrorOccurrences } from '../../application/usecases/error-occurrences.js';
import { errorOccurrenceOf } from '../../domain/error-occurrence.js';

/** Reads error occurrences from the spans that ended with the ERROR status. */
export class DrizzleErrorOccurrences implements ErrorOccurrences {
  constructor(private readonly db: Database) {}

  async of(projectId: string, since: Date | null) {
    const rows = await this.db
      .select({
        serviceName: spans.serviceName,
        name: spans.name,
        statusMessage: spans.statusMessage,
        startTime: spans.startTime,
        attributes: spans.attributes,
        events: spans.events,
      })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), eq(spans.statusCode, 'ERROR'), since === null ? undefined : gt(spans.startTime, since)));
    return rows.map(errorOccurrenceOf);
  }
}
