import { type ClickHouseTelemetryDatabase, clickHouseClientOf, openTelemetryDatabase, type TelemetryDatabaseConfig } from './telemetry-database.js';
import { attributeValuesOf } from './attribute-values.js';
import { utcMilliseconds } from './clickhouse-sql.js';
import { migrateTelemetryDatabase } from './telemetry-schema.js';

/** The ClickHouse of the integration tests, from CLICKHOUSE_URL, CLICKHOUSE_USER and CLICKHOUSE_PASSWORD. */
export function testTelemetryConfig(database: string): TelemetryDatabaseConfig | null {
  const { CLICKHOUSE_URL, CLICKHOUSE_USER, CLICKHOUSE_PASSWORD } = process.env;
  if (!CLICKHOUSE_URL || !CLICKHOUSE_USER || CLICKHOUSE_PASSWORD === undefined) return null;
  return { url: CLICKHOUSE_URL, username: CLICKHOUSE_USER, password: CLICKHOUSE_PASSWORD, database };
}

export interface TestTelemetryDatabase {
  telemetry: ClickHouseTelemetryDatabase;
  /** Empties the telemetry tables between tests. */
  truncate(): Promise<void>;
  /** Drops the database and closes the connection. */
  drop(): Promise<void>;
}

/**
 * A database of its own for one integration test file (`tracklime_test_<name>`), built by the same migrations as
 * production, so a file never writes to the real tables nor races another file.
 */
export async function openTestTelemetryDatabase(name: string): Promise<TestTelemetryDatabase> {
  const config = testTelemetryConfig(`tracklime_test_${name}`);
  if (!config) return Promise.reject(new Error('CLICKHOUSE_URL, CLICKHOUSE_USER and CLICKHOUSE_PASSWORD must be set to run the integration tests'));

  const admin = clickHouseClientOf(config, 'default');
  await admin.command({ query: `DROP DATABASE IF EXISTS ${config.database} SYNC` });
  await migrateTelemetryDatabase(config);
  const { telemetry, close } = openTelemetryDatabase(config);

  return {
    telemetry,
    truncate: async () => {
      for (const table of ['spans', 'logs', 'metrics']) await admin.command({ query: `TRUNCATE TABLE ${config.database}.${table} SYNC` });
    },
    drop: async () => {
      await close();
      await admin.command({ query: `DROP DATABASE IF EXISTS ${config.database} SYNC` });
      await admin.close();
    },
  };
}

/** A span for an integration test: what it does not say takes a plain default. */
export interface TestSpan {
  projectId: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string | null;
  serviceName?: string;
  serviceVersion?: string | null;
  name?: string;
  kind?: string;
  statusCode?: string;
  statusMessage?: string | null;
  startTime?: Date;
  durationMs?: number;
  attributes?: unknown;
  resourceAttributes?: unknown;
  events?: unknown;
}

export function spanRow(span: TestSpan) {
  const start = span.startTime ?? new Date('2026-12-08T10:00:00Z');
  const duration = span.durationMs ?? 100;
  const attributes = span.attributes ?? {};
  const resourceAttributes = span.resourceAttributes ?? {};
  return {
    project_id: span.projectId,
    trace_id: span.traceId,
    span_id: span.spanId,
    parent_span_id: span.parentSpanId ?? '',
    service_name: span.serviceName ?? 'shop',
    service_namespace: '',
    service_version: span.serviceVersion ?? '',
    name: span.name ?? 'work',
    kind: span.kind ?? 'SERVER',
    status_code: span.statusCode ?? 'OK',
    status_message: span.statusMessage ?? '',
    start_time: utcMilliseconds(start),
    end_time: utcMilliseconds(new Date(start.getTime() + duration)),
    duration_ms: duration,
    attributes: JSON.stringify(attributes),
    resource_attributes: JSON.stringify(resourceAttributes),
    attribute_values: attributeValuesOf(attributes, resourceAttributes),
    events: JSON.stringify(span.events ?? []),
    links: '[]',
  };
}

/** A log for an integration test. */
export interface TestLog {
  projectId: string;
  body: string;
  timestamp: Date;
  traceId?: string | null;
  spanId?: string | null;
  serviceName?: string;
  severityNumber?: number;
  severityText?: string;
  attributes?: Record<string, unknown>;
  resourceAttributes?: Record<string, unknown>;
}

export function logRow(log: TestLog) {
  const attributes = log.attributes ?? {};
  const resourceAttributes = log.resourceAttributes ?? {};
  return {
    project_id: log.projectId,
    timestamp: utcMilliseconds(log.timestamp),
    observed_timestamp: utcMilliseconds(log.timestamp),
    trace_id: log.traceId ?? '',
    span_id: log.spanId ?? '',
    service_name: log.serviceName ?? 'shop',
    service_namespace: '',
    severity_number: log.severityNumber ?? 9,
    severity_text: log.severityText ?? 'INFO',
    body: log.body,
    attributes: JSON.stringify(attributes),
    resource_attributes: JSON.stringify(resourceAttributes),
    attribute_values: attributeValuesOf(attributes, resourceAttributes),
  };
}

export interface TestMetric {
  projectId: string;
  metricName: string;
  timestamp: Date;
  value?: number | null;
  serviceName?: string;
  metricType?: string;
  histogramCount?: number | null;
  histogramSum?: number | null;
  attributes?: Record<string, unknown>;
  resourceAttributes?: Record<string, unknown>;
}

export function metricRow(metric: TestMetric) {
  const attributes = metric.attributes ?? {};
  const resourceAttributes = metric.resourceAttributes ?? {};
  return {
    project_id: metric.projectId,
    service_name: metric.serviceName ?? 'shop',
    metric_name: metric.metricName,
    metric_type: metric.metricType ?? 'gauge',
    unit: '',
    description: '',
    timestamp: utcMilliseconds(metric.timestamp),
    value: metric.value ?? null,
    histogram_count: metric.histogramCount ?? null,
    histogram_sum: metric.histogramSum ?? null,
    histogram_buckets: '',
    attributes: JSON.stringify(attributes),
    resource_attributes: JSON.stringify(resourceAttributes),
    attribute_values: attributeValuesOf(attributes, resourceAttributes),
  };
}
