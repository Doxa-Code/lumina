import { TELEMETRY_KINDS, type TelemetryKind, retentionCutoff } from '../../domain/data-retention.js';
import type { Clock } from './clock.js';
import type { ExpiredTelemetry } from './expired-telemetry.js';

/** Deletes the logs, spans and metrics older than the retention days of their project. Runs once a day. */
export class ApplyDataRetention {
  constructor(
    private readonly telemetry: ExpiredTelemetry,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<{ deleted: Record<TelemetryKind, number> }> {
    const now = this.clock.now();
    const deleted: Record<TelemetryKind, number> = { logs: 0, spans: 0, metrics: 0 };
    for (const { projectId, retentionDays } of await this.telemetry.retentions()) {
      const before = retentionCutoff(now, retentionDays);
      for (const kind of TELEMETRY_KINDS) {
        deleted[kind] += await this.telemetry.deleteExpired(kind, projectId, before);
      }
    }
    return { deleted };
  }
}
