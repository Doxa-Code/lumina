import { describe, expect, it } from 'vitest';
import { ListEndUsers } from './list-end-users.js';
import type { SupportTelemetry } from './support-telemetry.js';

describe('ListEndUsers', () => {
  it('lists up to 100 end users seen in the last 7 days', async () => {
    const asked: Array<{ since: Date; limit: number }> = [];
    const telemetry: SupportTelemetry = {
      requestsOf: async () => [],
      logsOf: async () => [],
      recentEndUsers: async (_projectId, since, limit) => {
        asked.push({ since, limit });
        return [{ identifier: 'ada-42', lastSeenAt: since, requestCount: 3, failedRequestCount: 1 }];
      },
    };

    const endUsers = await new ListEndUsers(telemetry, { now: () => new Date('2026-12-08T12:00:00Z') }).execute({ projectId: 'p1' });

    expect(asked).toEqual([{ since: new Date('2026-12-01T12:00:00Z'), limit: 100 }]);
    expect(endUsers.map((endUser) => endUser.identifier)).toEqual(['ada-42']);
  });
});
