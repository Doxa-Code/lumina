import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import { param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { momentOf } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { AlertQueryRunner, QueryPeriod, SeriesPoint } from '../../application/usecases/alert-query-runner.js';
import type { GroupValue } from '../../domain/alert-check.js';
import { calculationOf, conditionsOf, groupKeyOf, seriesStepSeconds, sliceOf, tableOf } from './alert-query-sql.js';

/** A check compares at most this many groups: a query grouped by something unique (a trace id) stops here. */
const CHECKED_GROUPS = 1000;
/** The series draws only the largest groups: the chart has seven series colors (red is kept for the threshold). */
const DRAWN_GROUPS = 7;

const MINUTE_MS = 60_000;

// The aliases never repeat a column name (`value` is one of metrics): ClickHouse would read the alias there instead.
export class ClickHouseAlertQueryRunner implements AlertQueryRunner {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async totals(projectId: string, query: AlertQueryDefinition, period: QueryPeriod): Promise<GroupValue[]> {
    return this.groupTotals(projectId, query, period, CHECKED_GROUPS);
  }

  async series(projectId: string, query: AlertQueryDefinition, period: QueryPeriod): Promise<SeriesPoint[]> {
    const drawn = (await this.groupTotals(projectId, query, period, DRAWN_GROUPS)).map((total) => total.group);
    if (drawn.length === 0) return [];

    const step = seriesStepSeconds(Math.round((period.to.getTime() - period.from.getTime()) / MINUTE_MS));
    const rows = await this.telemetry.rows<{ slice: string; group_key: string; calculated: number | null }>(sql`
      SELECT ${sliceOf(query, step)} AS slice, ${groupKeyOf(query)} AS group_key, ${calculationOf(query)} AS calculated
      FROM ${tableOf(query)}
      WHERE ${conditionsOf(query, projectId, period)} AND has(${param.strings(drawn)}, group_key)
      GROUP BY slice, group_key
      ORDER BY slice`);

    const points = new Map<number, SeriesPoint>();
    for (const row of rows) {
      if (row.calculated === null || Number.isNaN(Number(row.calculated))) continue;
      const time = momentOf(row.slice);
      const point = points.get(time.getTime()) ?? { time, values: {} };
      point.values[row.group_key] = Number(row.calculated);
      points.set(time.getTime(), point);
    }
    return [...points.values()];
  }

  private async groupTotals(projectId: string, query: AlertQueryDefinition, period: QueryPeriod, limit: number): Promise<GroupValue[]> {
    const rows = await this.telemetry.rows<{ group_key: string; calculated: number | null }>(sql`
      SELECT ${groupKeyOf(query)} AS group_key, ${calculationOf(query)} AS calculated
      FROM ${tableOf(query)}
      WHERE ${conditionsOf(query, projectId, period)}
      GROUP BY group_key
      ORDER BY calculated DESC NULLS LAST
      LIMIT ${param.int(limit)}`);

    return rows.flatMap((row) =>
      row.calculated === null || Number.isNaN(Number(row.calculated)) ? [] : [{ group: row.group_key, value: Number(row.calculated) }],
    );
  }
}
