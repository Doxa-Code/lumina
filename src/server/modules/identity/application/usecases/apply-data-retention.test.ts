import { describe, expect, it } from 'vitest';
import type { TelemetryKind } from '../../domain/data-retention.js';
import { ApplyDataRetention } from './apply-data-retention.js';
import type { ExpiredTelemetry } from './expired-telemetry.js';

const NOW = new Date('2026-12-09T03:30:00Z');

/** Holds how many expired items each project has of each kind, and gives them away a batch at a time. */
class FakeExpiredTelemetry implements ExpiredTelemetry {
  readonly calls: { kind: TelemetryKind; projectId: string; before: Date; limit: number }[] = [];

  constructor(
    private readonly projects: { projectId: string; retentionDays: number }[],
    private readonly expired: Record<string, Partial<Record<TelemetryKind, number>>>,
  ) {}

  async retentions() {
    return this.projects;
  }

  async deleteExpired(kind: TelemetryKind, projectId: string, before: Date, limit: number) {
    this.calls.push({ kind, projectId, before, limit });
    const left = this.expired[projectId]?.[kind] ?? 0;
    const deleted = Math.min(left, limit);
    this.expired[projectId] = { ...this.expired[projectId], [kind]: left - deleted };
    return deleted;
  }
}

describe('ApplyDataRetention', () => {
  it('deletes the logs, spans and metrics older than the retention of each project, a batch at a time', async () => {
    const telemetry = new FakeExpiredTelemetry(
      [
        { projectId: 'p1', retentionDays: 7 },
        { projectId: 'p2', retentionDays: 30 },
      ],
      { p1: { spans: 5, logs: 2 }, p2: { metrics: 4 } },
    );

    const applied = await new ApplyDataRetention(telemetry, { now: () => NOW }, 2).execute();

    expect(applied).toEqual({ deleted: { logs: 2, spans: 5, metrics: 4 } });
    expect(telemetry.calls.filter((call) => call.kind === 'spans' && call.projectId === 'p1').map((call) => call.limit)).toEqual([2, 2, 2]);
    expect(new Set(telemetry.calls.filter((call) => call.projectId === 'p1').map((call) => call.before.toISOString()))).toEqual(
      new Set(['2026-12-02T03:30:00.000Z']),
    );
    expect(new Set(telemetry.calls.filter((call) => call.projectId === 'p2').map((call) => call.before.toISOString()))).toEqual(
      new Set(['2026-11-09T03:30:00.000Z']),
    );
  });
});
