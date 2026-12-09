import { and, eq, gt, sql } from 'drizzle-orm';
import { spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { ErrorOccurrences } from '../../application/usecases/error-occurrences.js';
import { errorOccurrenceOf } from '../../domain/error-occurrence.js';

/** The attributes of the first `exception` event of the span, as `errorOccurrenceOf` finds them. */
const exceptionAttributes = sql`(
  SELECT listed.event -> 'attributes'
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${spans.events}) = 'array' THEN ${spans.events} ELSE '[]'::jsonb END)
    WITH ORDINALITY AS listed(event, position)
  WHERE jsonb_typeof(listed.event) = 'object' AND listed.event ->> 'name' = 'exception'
  ORDER BY listed.position
  LIMIT 1
)`;

/** An `exception.*` attribute of the span itself, or else of its exception event. */
const exceptionText = (key: string) =>
  sql`COALESCE(
    CASE WHEN jsonb_typeof(${spans.attributes}) = 'object' THEN ${spans.attributes} ->> ${key} END,
    CASE WHEN jsonb_typeof(${exceptionAttributes}) = 'object' THEN ${exceptionAttributes} ->> ${key} END
  )`;

/** The service, type and message of an error span, read in the database the way `errorOccurrenceOf` reads them. */
const wording = {
  serviceName: sql<string>`COALESCE(NULLIF(${spans.serviceName}, ''), 'unknown')`,
  type: sql<string>`COALESCE(${exceptionText('exception.type')}, 'Error')`,
  message: sql<string>`COALESCE(${exceptionText('exception.message')}, NULLIF(${spans.statusMessage}, ''), NULLIF(${spans.name}, ''), 'Unknown error')`,
};

/** Reads error occurrences from the spans that ended with the ERROR status. */
export class DrizzleErrorOccurrences implements ErrorOccurrences {
  constructor(private readonly db: Database) {}

  async of(projectId: string, since: Date) {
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
      .where(and(eq(spans.projectId, projectId), eq(spans.statusCode, 'ERROR'), gt(spans.startTime, since)));
    return rows.map(errorOccurrenceOf);
  }

  async identicalOf(projectId: string) {
    // GROUP BY by position: the wording carries parameters, and Postgres never matches two copies of them.
    return this.db
      .select({
        serviceName: wording.serviceName,
        type: wording.type,
        message: wording.message,
        count: sql<number>`count(*)`.mapWith(Number),
        firstSeenAt: sql<Date>`min(${spans.startTime})`.mapWith(spans.startTime),
        lastSeenAt: sql<Date>`max(${spans.startTime})`.mapWith(spans.startTime),
      })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), eq(spans.statusCode, 'ERROR')))
      .groupBy(sql`1`, sql`2`, sql`3`);
  }
}
