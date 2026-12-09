import type postgres from 'postgres';
import { attributeValuesOf } from './attribute-values.js';
import { raw, sql, utcMilliseconds } from './clickhouse-sql.js';
import type { TelemetryDatabase, TelemetryTable } from './telemetry-database.js';

/**
 * Copies the telemetry Postgres kept before ClickHouse to ClickHouse, keeping the ids. The copied rows carry this
 * ingestion moment (the epoch), which nothing ingested has: a new run first deletes them, so it never doubles a row.
 */
export const COPIED_INGESTION = '1970-01-01 00:00:00.000';

type Json = Record<string, unknown> | unknown[] | string | null;

/** A jsonb value as the driver gives it; some rows were written as JSON text inside the jsonb. */
function parsed(json: Json): Record<string, unknown> | unknown[] | null {
  if (typeof json !== 'string') return json;
  try {
    return JSON.parse(json) as Record<string, unknown> | unknown[];
  } catch {
    return null;
  }
}

export interface PostgresSpan {
  id: string;
  project_id: string;
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  service_name: string;
  service_namespace: string | null;
  service_version: string | null;
  name: string;
  kind: string;
  status_code: string;
  status_message: string | null;
  start_time: Date;
  end_time: Date;
  duration_ms: number | null;
  attributes: Json;
  resource_attributes: Json;
  events: Json;
  links: Json;
}

export interface PostgresLog {
  id: string;
  project_id: string;
  trace_id: string | null;
  span_id: string | null;
  service_name: string;
  service_namespace: string | null;
  timestamp: Date;
  observed_timestamp: Date;
  severity_number: string;
  severity_text: string | null;
  body: string | null;
  attributes: Json;
  resource_attributes: Json;
}

export interface PostgresMetric {
  id: string;
  project_id: string;
  service_name: string;
  metric_name: string;
  metric_type: string;
  unit: string | null;
  description: string | null;
  timestamp: Date;
  value_int: number | string | null;
  value_double: number | null;
  histogram_count: number | string | null;
  histogram_sum: number | null;
  histogram_buckets: Json;
  attributes: Json;
  resource_attributes: Json;
}

function objectOf(json: Json): Record<string, unknown> {
  const value = parsed(json);
  return value && !Array.isArray(value) && typeof value === 'object' ? value : {};
}

function listOf(json: Json): unknown[] {
  const value = parsed(json);
  return Array.isArray(value) ? value : [];
}
const numberOrNull = (value: number | string | null): number | null => (value === null ? null : Number(value));

function attributeColumns(attributes: Json, resourceAttributes: Json) {
  const own = objectOf(attributes);
  const resource = objectOf(resourceAttributes);
  return { attributes: JSON.stringify(own), resource_attributes: JSON.stringify(resource), attribute_values: attributeValuesOf(own, resource) };
}

export const spanRowOf = (span: PostgresSpan) => ({
  id: span.id,
  project_id: span.project_id,
  trace_id: span.trace_id,
  span_id: span.span_id,
  parent_span_id: span.parent_span_id ?? '',
  service_name: span.service_name,
  service_namespace: span.service_namespace ?? '',
  service_version: span.service_version ?? '',
  name: span.name,
  kind: span.kind,
  status_code: span.status_code,
  status_message: span.status_message ?? '',
  start_time: utcMilliseconds(span.start_time),
  end_time: utcMilliseconds(span.end_time),
  duration_ms: span.duration_ms ?? span.end_time.getTime() - span.start_time.getTime(),
  ...attributeColumns(span.attributes, span.resource_attributes),
  events: JSON.stringify(listOf(span.events)),
  links: JSON.stringify(listOf(span.links)),
  ingested_at: COPIED_INGESTION,
});

export const logRowOf = (log: PostgresLog) => ({
  id: log.id,
  project_id: log.project_id,
  timestamp: utcMilliseconds(log.timestamp),
  observed_timestamp: utcMilliseconds(log.observed_timestamp),
  trace_id: log.trace_id ?? '',
  span_id: log.span_id ?? '',
  service_name: log.service_name,
  service_namespace: log.service_namespace ?? '',
  severity_number: Math.min(255, Math.max(0, Number.parseInt(log.severity_number, 10) || 0)),
  severity_text: log.severity_text ?? '',
  body: log.body ?? '',
  ...attributeColumns(log.attributes, log.resource_attributes),
  ingested_at: COPIED_INGESTION,
});

export const metricRowOf = (metric: PostgresMetric) => ({
  id: metric.id,
  project_id: metric.project_id,
  service_name: metric.service_name,
  metric_name: metric.metric_name,
  metric_type: metric.metric_type,
  unit: metric.unit ?? '',
  description: metric.description ?? '',
  timestamp: utcMilliseconds(metric.timestamp),
  value: metric.value_double ?? numberOrNull(metric.value_int),
  histogram_count: numberOrNull(metric.histogram_count),
  histogram_sum: metric.histogram_sum,
  histogram_buckets: metric.histogram_buckets === null ? '' : JSON.stringify(parsed(metric.histogram_buckets)),
  ...attributeColumns(metric.attributes, metric.resource_attributes),
  ingested_at: COPIED_INGESTION,
});

const SOURCES: Readonly<Record<TelemetryTable, { time: string; rowOf: (row: never) => object }>> = {
  spans: { time: 'start_time', rowOf: spanRowOf },
  logs: { time: 'timestamp', rowOf: logRowOf },
  metrics: { time: 'timestamp', rowOf: metricRowOf },
};

export interface TelemetryCopy {
  /** The Postgres that kept the telemetry. */
  postgres: postgres.Sql;
  telemetry: TelemetryDatabase;
  /** Only the telemetry recorded from this moment on is copied. */
  since: Date;
  batchSize?: number;
  onBatch?: (table: TelemetryTable, copied: number) => void;
}

/** Copies spans, logs and metrics recorded since the moment, a batch at a time; answers how many rows of each. */
export async function copyTelemetry({ postgres: database, telemetry, since, batchSize = 5_000, onBatch }: TelemetryCopy) {
  const copied: Record<TelemetryTable, number> = { spans: 0, logs: 0, metrics: 0 };
  for (const table of Object.keys(SOURCES) as TelemetryTable[]) {
    const source = SOURCES[table];
    await telemetry.command(sql`DELETE FROM ${raw(table)} WHERE ingested_at = ${raw(`'${COPIED_INGESTION}'`)}`);
    const rows = database`SELECT * FROM ${database(table)} WHERE ${database(source.time)} >= ${since}`.cursor(batchSize);
    for await (const batch of rows) {
      await telemetry.insert(table, batch.map((row) => source.rowOf(row as never)));
      copied[table] += batch.length;
      onBatch?.(table, copied[table]);
    }
  }
  return copied;
}
