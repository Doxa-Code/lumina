import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

/** The queries a repository runs, on the connection or inside a transaction. */
export type DatabaseQueries = Pick<PostgresJsDatabase, 'select' | 'insert' | 'update' | 'delete'>;

/** What a repository needs from the connection, whatever schema it was opened with. */
export type Database = DatabaseQueries & {
  /** Runs the queries together: all of them are kept, or none if one fails. */
  transaction<T>(run: (transaction: DatabaseQueries) => Promise<T>): Promise<T>;
};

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
