import { param, raw, sql } from './clickhouse-sql.js';
import { clickHouseClientOf, openTelemetryDatabase, type TelemetryDatabaseConfig } from './telemetry-database.js';

/**
 * The schema of the telemetry database, one migration at a time, applied when the server starts. Drizzle does
 * not speak ClickHouse: this list is the migration history, so a migration is never edited once released.
 *
 * - Attributes are kept twice: as the JSON that was sent (shown as it is) and flattened in `attribute_values`
 *   (path -> text, see attributeValuesOf), which filters read and the bloom filter indexes answer.
 * - The sort key starts with the project and the time: every screen reads one project in a period.
 * - Spans are a ReplacingMergeTree: a batch an exporter sends twice keeps one copy of each span.
 */
export const TELEMETRY_MIGRATIONS: ReadonlyArray<{ id: string; statement: string }> = [
  {
    id: '0001_spans',
    statement: `CREATE TABLE IF NOT EXISTS spans (
      project_id UUID,
      trace_id String CODEC(ZSTD(1)),
      span_id String CODEC(ZSTD(1)),
      parent_span_id String CODEC(ZSTD(1)),
      service_name LowCardinality(String),
      service_namespace LowCardinality(String),
      service_version LowCardinality(String),
      name String CODEC(ZSTD(1)),
      kind LowCardinality(String),
      status_code LowCardinality(String),
      status_message String CODEC(ZSTD(1)),
      start_time DateTime64(3, 'UTC') CODEC(Delta, ZSTD(1)),
      end_time DateTime64(3, 'UTC') CODEC(Delta, ZSTD(1)),
      duration_ms Float64 CODEC(ZSTD(1)),
      attributes String CODEC(ZSTD(3)),
      resource_attributes String CODEC(ZSTD(3)),
      attribute_values Map(LowCardinality(String), String) CODEC(ZSTD(1)),
      events String CODEC(ZSTD(3)),
      links String CODEC(ZSTD(3)),
      id UUID DEFAULT generateUUIDv4(),
      ingested_at DateTime64(3, 'UTC') DEFAULT now64(3),
      INDEX trace_id_index trace_id TYPE bloom_filter(0.001) GRANULARITY 1,
      INDEX span_id_index span_id TYPE bloom_filter(0.001) GRANULARITY 1,
      INDEX attribute_keys_index mapKeys(attribute_values) TYPE bloom_filter(0.01) GRANULARITY 1,
      INDEX attribute_values_index mapValues(attribute_values) TYPE bloom_filter(0.01) GRANULARITY 1
    )
    ENGINE = ReplacingMergeTree(ingested_at)
    PARTITION BY toYYYYMM(start_time)
    ORDER BY (project_id, start_time, trace_id, span_id)`,
  },
  {
    id: '0002_logs',
    statement: `CREATE TABLE IF NOT EXISTS logs (
      project_id UUID,
      timestamp DateTime64(3, 'UTC') CODEC(Delta, ZSTD(1)),
      observed_timestamp DateTime64(3, 'UTC') CODEC(Delta, ZSTD(1)),
      trace_id String CODEC(ZSTD(1)),
      span_id String CODEC(ZSTD(1)),
      service_name LowCardinality(String),
      service_namespace LowCardinality(String),
      severity_number UInt8,
      severity_text LowCardinality(String),
      body String CODEC(ZSTD(3)),
      attributes String CODEC(ZSTD(3)),
      resource_attributes String CODEC(ZSTD(3)),
      attribute_values Map(LowCardinality(String), String) CODEC(ZSTD(1)),
      id UUID DEFAULT generateUUIDv4(),
      ingested_at DateTime64(3, 'UTC') DEFAULT now64(3),
      INDEX trace_id_index trace_id TYPE bloom_filter(0.001) GRANULARITY 1,
      INDEX attribute_keys_index mapKeys(attribute_values) TYPE bloom_filter(0.01) GRANULARITY 1,
      INDEX attribute_values_index mapValues(attribute_values) TYPE bloom_filter(0.01) GRANULARITY 1
    )
    ENGINE = MergeTree
    PARTITION BY toYYYYMM(timestamp)
    ORDER BY (project_id, timestamp)`,
  },
  {
    id: '0003_metrics',
    statement: `CREATE TABLE IF NOT EXISTS metrics (
      project_id UUID,
      service_name LowCardinality(String),
      metric_name LowCardinality(String),
      metric_type LowCardinality(String),
      unit LowCardinality(String),
      description LowCardinality(String),
      timestamp DateTime64(3, 'UTC') CODEC(Delta, ZSTD(1)),
      value Nullable(Float64) CODEC(ZSTD(1)),
      histogram_count Nullable(UInt64) CODEC(ZSTD(1)),
      histogram_sum Nullable(Float64) CODEC(ZSTD(1)),
      histogram_buckets String CODEC(ZSTD(3)),
      attributes String CODEC(ZSTD(3)),
      resource_attributes String CODEC(ZSTD(3)),
      attribute_values Map(LowCardinality(String), String) CODEC(ZSTD(1)),
      id UUID DEFAULT generateUUIDv4(),
      ingested_at DateTime64(3, 'UTC') DEFAULT now64(3)
    )
    ENGINE = MergeTree
    PARTITION BY toYYYYMM(timestamp)
    ORDER BY (project_id, metric_name, timestamp)`,
  },
];

/** Creates the database if needed and applies the migrations it has not seen yet, in order. */
export async function migrateTelemetryDatabase(config: TelemetryDatabaseConfig): Promise<string[]> {
  // The database of the config may not exist yet: it is created through the server's default database.
  const admin = clickHouseClientOf(config, 'default');
  try {
    await admin.command({ query: `CREATE DATABASE IF NOT EXISTS ${quoted(config.database)}` });
  } finally {
    await admin.close();
  }

  const { telemetry, close } = openTelemetryDatabase(config);
  try {
    await telemetry.command(
      sql`CREATE TABLE IF NOT EXISTS telemetry_migrations (id String, applied_at DateTime64(3, 'UTC') DEFAULT now64(3)) ENGINE = MergeTree ORDER BY id`,
    );
    const applied = new Set((await telemetry.rows<{ id: string }>(sql`SELECT id FROM telemetry_migrations`)).map((row) => row.id));
    const pending = TELEMETRY_MIGRATIONS.filter((migration) => !applied.has(migration.id));
    for (const migration of pending) {
      await telemetry.command(raw(migration.statement));
      await telemetry.command(sql`INSERT INTO telemetry_migrations (id) VALUES (${param.string(migration.id)})`);
    }
    return pending.map((migration) => migration.id);
  } finally {
    await close();
  }
}

/** A database name between backquotes; the names come from the configuration, never from a request. */
const quoted = (name: string) => `\`${name.replace(/`/g, '')}\``;
