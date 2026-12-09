import { logs } from '../../../../../infrastructure/database/schema/index.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { LogStore } from '../../application/usecases/log-store.js';
import type { LogRecord } from '../../domain/log-record.js';

export class DrizzleLogStore implements LogStore {
  constructor(private readonly db: Database) {}

  async insert(projectId: string, records: readonly LogRecord[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.insert(logs).values(
      records.map((record) => ({
        projectId,
        traceId: record.traceId,
        spanId: record.spanId,
        serviceName: record.serviceName,
        serviceNamespace: record.serviceNamespace,
        timestamp: record.timestamp,
        observedTimestamp: record.observedTimestamp,
        severityNumber: String(record.severityNumber),
        severityText: record.severityText,
        body: record.body,
        attributes: record.attributes,
        resourceAttributes: record.resourceAttributes,
      })),
    );
  }
}
