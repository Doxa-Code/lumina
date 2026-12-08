import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Email } from '../../domain/email.js';
import { User } from '../../domain/user.js';
import { DrizzleUserRepository } from './drizzle-user-repository.js';
import { describeUserRepositoryContract } from './user-repository.contract.js';

/** The tests never write to `public`: they copy the table structure to this schema and drop it at the end. */
const TEST_SCHEMA = 'tracklime_test';

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();

  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.users (LIKE public.users INCLUDING ALL)`);
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

describeUserRepositoryContract('DrizzleUserRepository', async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.users`);
  return new DrizzleUserRepository(drizzle(sql));
});

describe('DrizzleUserRepository saving a user that other code changed meanwhile', () => {
  it('writes only what the user changed, so a column changed by other code since it was found is kept', async () => {
    await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.users`);
    const repository = new DrizzleUserRepository(drizzle(sql));
    const registeredAt = new Date('2026-08-17T12:00:00.000Z');
    await repository.save(
      User.reconstitute({
        id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01',
        email: Email.restore('ada@example.com'),
        passwordHash: 'old-password-hash',
        name: 'Ada Lovelace',
        emailVerified: true,
        createdAt: registeredAt,
        updatedAt: registeredAt,
      }),
    );

    const found = await repository.findByEmail(Email.restore('ada@example.com'));
    // The legacy profile code renames the user while the password reset is under way.
    await sql.unsafe(`UPDATE ${TEST_SCHEMA}.users SET name = 'Ada King' WHERE email = 'ada@example.com'`);
    found?.requestPasswordReset('token-hash', new Date('2026-12-03T10:00:00.000Z'));
    if (found) await repository.save(found);

    const saved = await repository.findByEmail(Email.restore('ada@example.com'));
    expect(saved?.name).toBe('Ada King');
    expect(saved?.passwordReset?.matches('token-hash')).toBe(true);
  });
});
