import { openTelemetryDatabase, type TelemetryDatabaseConfig } from '../../server/kernel/infra/db/telemetry-database.js';

const url = process.env.CLICKHOUSE_URL;
if (!url) {
  throw new Error('CLICKHOUSE_URL is not set. Add it to .env (see .env.example).');
}

/** The ClickHouse that keeps spans, logs and metrics, from CLICKHOUSE_URL, CLICKHOUSE_USER and CLICKHOUSE_PASSWORD. */
export const telemetryConfig: TelemetryDatabaseConfig = {
  url,
  username: process.env.CLICKHOUSE_USER || 'default',
  password: process.env.CLICKHOUSE_PASSWORD ?? '',
  database: process.env.CLICKHOUSE_DATABASE || 'tracklime',
};

const connection = openTelemetryDatabase(telemetryConfig);

export const telemetry = connection.telemetry;

export async function closeTelemetry(): Promise<void> {
  await connection.close();
}
