import { type ClickHouseTelemetryDatabase, clickHouseClientOf, openTelemetryDatabase, type TelemetryDatabaseConfig } from './telemetry-database.js';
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
