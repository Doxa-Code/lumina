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
  it('takes along every row that points to it, so a project with error groups, alerts or dashboards can be deleted', async () => {
    const references = await sql<{ table: string; onDelete: string }[]>`
      SELECT c.conrelid::regclass::text AS table, c.confdeltype AS "onDelete"
      FROM pg_constraint c
      WHERE c.contype = 'f' AND c.confrelid = 'public.projects'::regclass
      ORDER BY 1`;

    // Spans, logs and metrics live in ClickHouse: the projects router erases them there before deleting the project.
    expect(references.map((r) => r.table)).toEqual(expect.arrayContaining(['error_groups', 'api_keys']));
    expect(references.map((r) => r.table)).not.toEqual(expect.arrayContaining(['spans']));
    const blocking = references.filter((r) => r.onDelete !== 'c').map((r) => r.table);
    expect(blocking).toEqual([]);
  });
});
