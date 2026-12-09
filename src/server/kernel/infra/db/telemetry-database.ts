import http from 'node:http';
import https from 'node:https';
import { type ClickHouseClient, ClickHouseLogLevel, createClient } from '@clickhouse/client';
import { compile, type Fragment } from './clickhouse-sql.js';

/** Where spans, logs and metrics are kept: a ClickHouse database. */
export interface TelemetryDatabaseConfig {
  url: string;
  username: string;
  password: string;
  database: string;
}

/** The ClickHouse of the app, from CLICKHOUSE_URL, CLICKHOUSE_USER, CLICKHOUSE_PASSWORD and CLICKHOUSE_DATABASE. */
export function telemetryConfigOf(env: Readonly<Record<string, string | undefined>>): TelemetryDatabaseConfig | null {
  if (!env.CLICKHOUSE_URL) return null;
  return {
    url: env.CLICKHOUSE_URL,
    username: env.CLICKHOUSE_USER || 'default',
    password: env.CLICKHOUSE_PASSWORD ?? '',
    database: env.CLICKHOUSE_DATABASE || 'tracklime',
  };
}

/** The tables of the telemetry database. */
export type TelemetryTable = 'spans' | 'logs' | 'metrics';

/** What a telemetry adapter needs from ClickHouse. */
export interface TelemetryDatabase {
  /** Runs a SELECT and answers its rows. */
  rows<Row>(query: Fragment): Promise<Row[]>;
  /** Runs a statement that answers no rows (DELETE, CREATE). */
  command(query: Fragment): Promise<void>;
  /** Writes the rows, batched by the server (async insert), and waits until they are stored. */
  insert(table: TelemetryTable, rows: readonly object[]): Promise<void>;
}

/** Moments come back as ISO text and counts as numbers, so a row reads like the ones Postgres gave. */
const READ_SETTINGS = { date_time_output_format: 'iso', output_format_json_quote_64bit_integers: 0 } as const;

/**
 * The most a single insert sends. The Passron gateway refuses bodies over 10 MB, and the low-memory server parses
 * each insert whole: a large batch goes in several inserts instead.
 */
const MAX_INSERT_BYTES = 4 * 1024 * 1024;

/** The rows in order, in batches whose JSON lines (JSONEachRow) stay under the size; a larger row goes alone. */
export function insertBatchesOf<Row extends object>(rows: readonly Row[], maxBytes: number): Row[][] {
  const batches: Row[][] = [];
  let batch: Row[] = [];
  let bytes = 0;
  for (const row of rows) {
    const rowBytes = Buffer.byteLength(JSON.stringify(row)) + 1;
    if (batch.length > 0 && bytes + rowBytes > maxBytes) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(row);
    bytes += rowBytes;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

export class ClickHouseTelemetryDatabase implements TelemetryDatabase {
  constructor(private readonly client: ClickHouseClient) {}

  async rows<Row>(query: Fragment): Promise<Row[]> {
    const { query: text, params } = compile(query);
    const result = await this.client.query({ query: text, query_params: params, format: 'JSONEachRow', clickhouse_settings: READ_SETTINGS });
    return result.json<Row>();
  }

  async command(query: Fragment): Promise<void> {
    const { query: text, params } = compile(query);
    await this.client.command({ query: text, query_params: params });
  }

  async insert(table: TelemetryTable, rows: readonly object[]): Promise<void> {
    for (const batch of insertBatchesOf(rows, MAX_INSERT_BYTES)) {
      await this.client.insert({
        table,
        values: batch,
        format: 'JSONEachRow',
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1, date_time_input_format: 'best_effort' },
      });
    }
  }
}

/**
 * A client of the ClickHouse of the config, on another database when asked (`default`, to create the database).
 * It goes out through Node's global agent: under Passron (NODE_USE_ENV_PROXY) only that agent takes the gateway,
 * which swaps the password placeholder for the real one. Bodies stay plain for the gateway to read.
 */
export function clickHouseClientOf(config: TelemetryDatabaseConfig, database = config.database): ClickHouseClient {
  return createClient({
    url: config.url,
    username: config.username,
    password: config.password,
    database,
    request_timeout: 60_000,
    compression: { request: false, response: false },
    http_agent: config.url.startsWith('https:') ? https.globalAgent : http.globalAgent,
    set_basic_auth_header: true,
    // A failed query reaches its caller, which reports it: the client's own log would say it twice.
    log: { level: ClickHouseLogLevel.OFF },
  });
}

export function openTelemetryDatabase(config: TelemetryDatabaseConfig) {
  const client = clickHouseClientOf(config);
  return { telemetry: new ClickHouseTelemetryDatabase(client), close: () => client.close() };
}
