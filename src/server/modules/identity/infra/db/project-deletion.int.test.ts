import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Reads the constraints of the migrated `public` schema; it writes nothing. */
let sql: postgres.Sql;

beforeAll(() => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, onnotice: () => {} });
});

afterAll(async () => {
  await sql.end();
});

describe('deleting a project', () => {
  it('takes along every row that points to it, so a project that already received telemetry can be deleted', async () => {
    const references = await sql<{ table: string; onDelete: string }[]>`
      SELECT c.conrelid::regclass::text AS table, c.confdeltype AS "onDelete"
      FROM pg_constraint c
      WHERE c.contype = 'f' AND c.confrelid = 'public.projects'::regclass
      ORDER BY 1`;

    expect(references.map((r) => r.table)).toEqual(expect.arrayContaining(['spans', 'logs', 'metrics']));
    const blocking = references.filter((r) => r.onDelete !== 'c').map((r) => r.table);
    expect(blocking).toEqual([]);
  });
});
