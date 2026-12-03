import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

/** What a repository needs from the connection, whatever schema it was opened with. */
export type Database = Pick<PostgresJsDatabase, 'select' | 'insert' | 'update' | 'delete'>;

export function createDatabase<TSchema extends Record<string, unknown>>(
  connectionString: string,
  schema: TSchema
) {
  const queryClient = postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });

  return {
    db: drizzle(queryClient, { schema }),
    close: () => queryClient.end(),
  };
}
