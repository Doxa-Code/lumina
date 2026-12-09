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
    if (rows.length === 0) return;
    await this.client.insert({
      table,
      values: [...rows],
      format: 'JSONEachRow',
      clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1, date_time_input_format: 'best_effort' },
    });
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
