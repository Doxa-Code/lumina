import { param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf } from '../../../../kernel/infra/db/telemetry-rows.js';

/** A metric is drawn with at most this many points. */
const DRAWN_POINTS = 1000;

/** The metrics page of the app and the MCP tools: the metrics a project sends and their points, read in ClickHouse. */
export class ClickHouseMetricExplorer {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  /** Every metric seen since the moment, the latest seen first, summed up over its points. */
  async list(projectId: string, since: Date, criteria: { type?: string; limit: number }) {
    const rows = await this.telemetry.rows<{
      name: string;
      type: string;
      unit: string;
      points: number;
      avg_value: number | null;
      min_value: number | null;
      max_value: number | null;
      last_value: number | null;
      last_seen: string;
    }>(sql`
      SELECT metric_name AS name, metric_type AS type, unit, count() AS points,
        avg(value) AS avg_value, min(value) AS min_value, max(value) AS max_value,
        argMax(value, timestamp) AS last_value, max(timestamp) AS last_seen
      FROM metrics
      WHERE project_id = ${param.uuid(projectId)} AND timestamp >= ${param.time(since)}
        ${criteria.type ? sql`AND metric_type = ${param.string(criteria.type)}` : sql``}
      GROUP BY metric_name, metric_type, unit
      ORDER BY last_seen DESC
      LIMIT ${param.int(criteria.limit)}`);
    return rows.map((row) => ({
      name: row.name,
      type: row.type,
      unit: row.unit,
      count: Number(row.points),
      lastValue: Number(row.last_value) || 0,
      avgValue: Number(row.avg_value) || 0,
      minValue: Number(row.min_value) || 0,
      maxValue: Number(row.max_value) || 0,
      lastSeen: momentOf(row.last_seen).toISOString(),
    }));
  }

  /** The points of a metric since the moment, oldest first. */
  async points(projectId: string, name: string, since: Date) {
    const rows = await this.telemetry.rows<{ timestamp: string; value: number | null; attributes: string }>(sql`
      SELECT timestamp, value, attributes
      FROM metrics
      WHERE project_id = ${param.uuid(projectId)} AND metric_name = ${param.string(name)} AND timestamp >= ${param.time(since)}
      ORDER BY timestamp
      LIMIT ${param.int(DRAWN_POINTS)}`);
    return rows.map((row) => ({
      timestamp: momentOf(row.timestamp).toISOString(),
      value: Number(row.value) || 0,
      attributes: jsonOf(row.attributes, {}),
    }));
  }

  /** How many metrics and points the project sent since the moment, and of which types. */
  async stats(projectId: string, since: Date) {
    const [row] = await this.telemetry.rows<{ unique_metrics: number; total_points: number; types: string[] }>(sql`
      SELECT uniqExact(metric_name) AS unique_metrics, count() AS total_points, groupUniqArray(metric_type) AS types
      FROM metrics
      WHERE project_id = ${param.uuid(projectId)} AND timestamp >= ${param.time(since)}`);
    return {
      uniqueMetrics: Number(row?.unique_metrics ?? 0),
      totalDataPoints: Number(row?.total_points ?? 0),
      types: (row?.types ?? []).filter(Boolean),
    };
  }

  /** How many metrics of each type the project sent since the moment. */
  async types(projectId: string, since: Date) {
    const rows = await this.telemetry.rows<{ type: string; metrics: number }>(sql`
      SELECT metric_type AS type, uniqExact(metric_name) AS metrics
      FROM metrics
      WHERE project_id = ${param.uuid(projectId)} AND timestamp >= ${param.time(since)}
      GROUP BY metric_type`);
    return rows.map((row) => ({ type: row.type, count: Number(row.metrics) }));
  }
}
