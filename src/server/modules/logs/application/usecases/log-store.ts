import type { LogRecord } from '../../domain/log-record.js';

/** Where ingested logs are written. */
export interface LogStore {
  insert(projectId: string, records: readonly LogRecord[]): Promise<void>;
}
