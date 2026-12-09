/**
 * Copies the spans, logs and metrics Postgres kept in the last days (30 by default) to ClickHouse, once the app
 * writes and reads telemetry there. Running it again replaces what it copied before and never doubles a row.
 *
 *   node dist/copy-telemetry.cjs [days]          (in the container, with the env of the app)
 *   npx tsx scripts/copy-telemetry-to-clickhouse.ts [days]
 */
import postgres from 'postgres';
import { openTelemetryDatabase, telemetryConfigOf } from '../src/server/kernel/infra/db/telemetry-database';
import { copyTelemetry } from '../src/server/kernel/infra/db/postgres-telemetry-copy';
import { migrateTelemetryDatabase } from '../src/server/kernel/infra/db/telemetry-schema';

const DAY_MS = 24 * 60 * 60 * 1000;

async function main() {
  const days = Number.parseInt(process.argv[2] ?? '30', 10);
  const databaseUrl = process.env.DATABASE_URL;
  const config = telemetryConfigOf(process.env);
  if (!databaseUrl || !config || !Number.isInteger(days) || days < 1) {
    console.error('Usage: copy-telemetry [days], with DATABASE_URL and CLICKHOUSE_URL set.');
    process.exitCode = 1;
    return;
  }

  const since = new Date(Date.now() - days * DAY_MS);
  // The same schema the app creates when it starts, should the copy run first.
  await migrateTelemetryDatabase(config);
  const database = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  const { telemetry, close } = openTelemetryDatabase(config);
  console.log(`[Copy] Copying the telemetry recorded since ${since.toISOString()} to ClickHouse...`);
  try {
    const copied = await copyTelemetry({
      postgres: database,
      telemetry,
      since,
      batchSize: 10_000,
      onBatch: (table, count) => console.log(`[Copy] ${table}: ${count}`),
    });
    console.log(`[Copy] Done: ${copied.spans} span(s), ${copied.logs} log(s) and ${copied.metrics} metric point(s).`);
  } finally {
    await database.end();
    await close();
  }
}

main().catch((error: unknown) => {
  console.error('[Copy] Failed:', error);
  process.exitCode = 1;
});
