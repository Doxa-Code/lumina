import type { LogRecord } from '../../domain/log-record.js';

/** Where ingested logs are written and expired ones deleted. */
export interface LogStore {
  insert(projectId: string, records: readonly LogRecord[]): Promise<void>;
  /** Deletes the logs older than the retention of their project; answers how many went away. */
  deleteExpired(now: Date): Promise<number>;
}
