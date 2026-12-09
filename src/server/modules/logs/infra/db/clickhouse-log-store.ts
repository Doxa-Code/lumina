import { attributeValuesOf } from '../../../../kernel/infra/db/attribute-values.js';
import { utcMilliseconds } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import type { LogStore } from '../../application/usecases/log-store.js';
import type { LogRecord } from '../../domain/log-record.js';

export class ClickHouseLogStore implements LogStore {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async insert(projectId: string, records: readonly LogRecord[]): Promise<void> {
    await this.telemetry.insert(
      'logs',
      records.map((record) => ({
        project_id: projectId,
        timestamp: utcMilliseconds(record.timestamp),
        observed_timestamp: utcMilliseconds(record.observedTimestamp),
        trace_id: record.traceId ?? '',
        span_id: record.spanId ?? '',
        service_name: record.serviceName,
        service_namespace: record.serviceNamespace ?? '',
        severity_number: record.severityNumber,
        severity_text: record.severityText,
        body: record.body,
        attributes: JSON.stringify(record.attributes),
        resource_attributes: JSON.stringify(record.resourceAttributes),
        attribute_values: attributeValuesOf(record.attributes, record.resourceAttributes),
      })),
    );
  }
}
