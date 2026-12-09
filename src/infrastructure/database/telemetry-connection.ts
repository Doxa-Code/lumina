import { openTelemetryDatabase, type TelemetryDatabaseConfig, telemetryConfigOf } from '../../server/kernel/infra/db/telemetry-database.js';

const config = telemetryConfigOf(process.env);
if (!config) {
  throw new Error('CLICKHOUSE_URL is not set. Add it to .env (see .env.example).');
}

/** The ClickHouse that keeps spans, logs and metrics, from CLICKHOUSE_URL, CLICKHOUSE_USER and CLICKHOUSE_PASSWORD. */
export const telemetryConfig: TelemetryDatabaseConfig = config;

const connection = openTelemetryDatabase(telemetryConfig);

export const telemetry = connection.telemetry;

export async function closeTelemetry(): Promise<void> {
  await connection.close();
}
