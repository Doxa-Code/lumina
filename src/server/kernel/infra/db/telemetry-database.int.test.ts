import { expect, it } from 'vitest';
import { sql } from './clickhouse-sql.js';
import { logRow, openTestTelemetryDatabase } from './telemetry-test-database.js';

// About 30 MB of JSON: the Passron gateway refuses a body over 10 MB, so one insert would fail.
it('inserts a batch larger than the gateway takes in one body', async () => {
  const database = await openTestTelemetryDatabase('large_insert');
  try {
    const rows = Array.from({ length: 20_000 }, (_, index) =>
      logRow({ projectId: '1a2b3c4d-0000-4000-8000-000000000001', body: `${index} ${'x'.repeat(1_200)}`, timestamp: new Date('2026-12-08T10:00:00Z') }),
    );

    await database.telemetry.insert('logs', rows);

    const [row] = await database.telemetry.rows<{ n: number }>(sql`SELECT count() AS n FROM logs`);
    expect(Number(row?.n)).toBe(20_000);
  } finally {
    await database.drop();
  }
}, 120_000);
