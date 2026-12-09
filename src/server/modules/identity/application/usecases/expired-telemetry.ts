import type { ProjectRetention, TelemetryKind } from '../../domain/data-retention.js';

/** Where the telemetry past the retention of its project is found and deleted. */
export interface ExpiredTelemetry {
  /** The retention of every project. */
  retentions(): Promise<ProjectRetention[]>;
  /** Deletes the items of the kind the project recorded before the moment; answers how many went away. */
  deleteExpired(kind: TelemetryKind, projectId: string, before: Date): Promise<number>;
}
