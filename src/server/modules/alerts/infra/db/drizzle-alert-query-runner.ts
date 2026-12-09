import { and, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import type { AlertQueryRunner, QueryPeriod, SeriesPoint } from '../../application/usecases/alert-query-runner.js';
import type { GroupValue } from '../../domain/alert-check.js';
import { calculationOf, conditionsOf, groupKeyOf, seriesStepSeconds, sliceOf, sourceOf } from './alert-query-sql.js';

/** A check compares at most this many groups: a query grouped by something unique (a trace id) stops here. */
const CHECKED_GROUPS = 1000;
/** The series draws only the largest groups: the chart has seven series colors (red is kept for the threshold). */
const DRAWN_GROUPS = 7;

const MINUTE_MS = 60_000;

export class DrizzleAlertQueryRunner implements AlertQueryRunner {
  constructor(private readonly db: Database) {}

  async totals(projectId: string, query: AlertQueryDefinition, period: QueryPeriod): Promise<GroupValue[]> {
    return this.groupTotals(projectId, query, period, CHECKED_GROUPS);
  }

  async series(projectId: string, query: AlertQueryDefinition, period: QueryPeriod): Promise<SeriesPoint[]> {
    const drawn = (await this.groupTotals(projectId, query, period, DRAWN_GROUPS)).map((total) => total.group);
    if (drawn.length === 0) return [];

    const key = groupKeyOf(query);
    const step = seriesStepSeconds(Math.round((period.to.getTime() - period.from.getTime()) / MINUTE_MS));
    // GROUP BY by position: the key and the slice carry parameters, and Postgres never matches two copies of them.
    const rows = await this.db
      .select({ time: sliceOf(query, step), group: key, value: calculationOf(query) })
      .from(sourceOf(query).table)
      .where(and(...conditionsOf(query, projectId, period), inArray(key, drawn)))
      .groupBy(sql`1, 2`)
      .orderBy(sql`1`);

    const points = new Map<number, SeriesPoint>();
    for (const row of rows) {
      if (row.value === null) continue;
      const time = new Date(row.time);
      const point = points.get(time.getTime()) ?? { time, values: {} };
      point.values[row.group] = Number(row.value);
      points.set(time.getTime(), point);
    }
    return [...points.values()];
  }

  private async groupTotals(projectId: string, query: AlertQueryDefinition, period: QueryPeriod, limit: number): Promise<GroupValue[]> {
    const rows = await this.db
      .select({ group: groupKeyOf(query), value: calculationOf(query) })
      .from(sourceOf(query).table)
      .where(and(...conditionsOf(query, projectId, period)))
      .groupBy(sql`1`)
      .orderBy(sql`2 desc nulls last`)
      .limit(limit);

    return rows.flatMap((row) => (row.value === null ? [] : [{ group: row.group, value: Number(row.value) }]));
  }
}
