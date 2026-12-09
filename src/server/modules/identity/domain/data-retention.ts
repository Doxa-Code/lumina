/** The telemetry a project keeps only for its retention days. */
export const TELEMETRY_KINDS = ['logs', 'spans', 'metrics'] as const;
export type TelemetryKind = (typeof TELEMETRY_KINDS)[number];

/** How many days a project keeps its telemetry. */
export interface ProjectRetention {
  readonly projectId: string;
  readonly retentionDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The moment before which the telemetry of a project with this retention is no longer kept. */
export function retentionCutoff(now: Date, retentionDays: number): Date {
  return new Date(now.getTime() - retentionDays * DAY_MS);
}
