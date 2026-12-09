import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import { spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { ErrorGroupBriefs, ErrorGroupRecord } from '../../application/usecases/error-group-briefs.js';
import type { ErrorSpanRecord } from '../../domain/error-occurrence-detail.js';
import { containing } from './attribute-conditions.js';

/** How far before its last occurrence the latest span of an error group is looked for. */
const LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
/** The start of a title: the rest of a message usually changes from one occurrence to the next. */
const TITLE_PREFIX_LENGTH = 60;
const MIN_PREFIX_LENGTH = 10;

/** The title up to its first number (ids, counts), when that leaves enough text to tell errors apart. */
export function stablePrefixOf(title: string): string {
  const start = title.slice(0, TITLE_PREFIX_LENGTH);
  const beforeNumber = start.split(/\d/)[0] ?? '';
  return beforeNumber.length >= MIN_PREFIX_LENGTH ? beforeNumber : start;
}

export class DrizzleErrorGroupBriefs implements ErrorGroupBriefs {
  constructor(private readonly database: Database) {}

  async find(projectId: string, errorGroupId: string): Promise<ErrorGroupRecord | null> {
    const [row] = await this.database
      .select()
      .from(errorGroups)
      .where(and(eq(errorGroups.projectId, projectId), eq(errorGroups.id, errorGroupId)))
      .limit(1);
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      type: row.type,
      status: row.status,
      services: Array.isArray(row.services) ? row.services.map(String) : [],
      occurrences: Number(row.eventCount) || 0,
      firstSeenAt: row.firstSeenAt,
      lastSeenAt: row.lastSeenAt,
    };
  }

  async latestErrorSpan(projectId: string, errorGroup: ErrorGroupRecord): Promise<ErrorSpanRecord | null> {
    const message = sql`COALESCE(${spans.attributes} ->> 'exception.message', jsonb_path_query_first(${spans.events}, '$[*] ? (@.name == "exception").attributes."exception.message"') #>> '{}', NULLIF(${spans.statusMessage}, ''), ${spans.name})`;
    const scope = and(
      eq(spans.projectId, projectId),
      eq(spans.statusCode, 'ERROR'),
      errorGroup.services.length > 0 ? inArray(spans.serviceName, errorGroup.services) : undefined,
      gte(spans.startTime, new Date(errorGroup.lastSeenAt.getTime() - LOOKBACK_MS)),
      lte(spans.startTime, new Date(errorGroup.lastSeenAt.getTime() + 60_000)),
    );
    const latest = (condition: ReturnType<typeof sql>) =>
      this.database
        .select({
          traceId: spans.traceId,
          spanId: spans.spanId,
          serviceName: spans.serviceName,
          serviceVersion: spans.serviceVersion,
          name: spans.name,
          statusMessage: spans.statusMessage,
          startTime: spans.startTime,
          attributes: spans.attributes,
          resourceAttributes: spans.resourceAttributes,
          events: spans.events,
        })
        .from(spans)
        .where(and(scope, condition))
        .orderBy(desc(spans.startTime))
        .limit(1);

    const [exact] = await latest(sql`${message} = ${errorGroup.title}`);
    if (exact) return exact;
    // The title is the first message of the group: later ones may differ in ids and numbers at the end.
    const [similar] = await latest(sql`${message} ILIKE ${containing(stablePrefixOf(errorGroup.title)).slice(1)}`);
    return similar ?? null;
  }
}
