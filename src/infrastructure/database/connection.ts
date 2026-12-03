import { createDatabase } from '../../server/kernel/infra/db/client.js';
import * as schema from './schema/index.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Add it to .env (see .env.example).');
}

const database = createDatabase(connectionString, schema);

export const db = database.db;

export type Database = typeof db;

export async function closeDatabase(): Promise<void> {
  await database.close();
}
