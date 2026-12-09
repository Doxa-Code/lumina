import { describe, expect, it } from 'vitest';
import { buildTimeline, type TimelineLog, type TimelineRequest } from './timeline';

const request = (overrides: Partial<TimelineRequest>): TimelineRequest => ({
  traceId: 'a'.repeat(32),
  name: 'GET /cart',
  serviceName: 'shop',
  startedAt: new Date('2026-12-08T10:00:00Z'),
  durationMs: 120,
  failed: false,
  statusMessage: null,
  ...overrides,
});

const log = (overrides: Partial<TimelineLog>): TimelineLog => ({
  id: 'log-1',
  timestamp: new Date('2026-12-08T10:00:30Z'),
  severityNumber: 9,
  severityText: 'INFO',
  body: 'cart loaded',
  serviceName: 'shop',
  traceId: null,
  ...overrides,
});

describe('buildTimeline', () => {
  it('puts requests and logs together, most recent first', () => {
    const timeline = buildTimeline(
      [request({ traceId: '1'.repeat(32), startedAt: new Date('2026-12-08T10:00:00Z') }), request({ traceId: '2'.repeat(32), startedAt: new Date('2026-12-08T10:02:00Z') })],
      [log({ timestamp: new Date('2026-12-08T10:01:00Z') })],
    );

    expect(timeline.entries.map((entry) => entry.kind)).toEqual(['request', 'log', 'request']);
    expect(timeline.entries[0]).toMatchObject({ kind: 'request', traceId: '2'.repeat(32) });
  });

  it('sums up what the support team asks first: when, how much and how much failed', () => {
    const timeline = buildTimeline(
      [
        request({ startedAt: new Date('2026-12-08T09:00:00Z'), serviceName: 'shop' }),
        request({ startedAt: new Date('2026-12-08T11:00:00Z'), serviceName: 'payments', failed: true }),
      ],
      [log({ severityNumber: 17, timestamp: new Date('2026-12-08T10:00:00Z') }), log({ id: 'log-2', severityNumber: 9 })],
    );

    expect(timeline.summary).toEqual({
      firstSeenAt: new Date('2026-12-08T09:00:00Z'),
      lastSeenAt: new Date('2026-12-08T11:00:00Z'),
      requestCount: 2,
      failedRequestCount: 1,
      errorLogCount: 1,
      services: ['payments', 'shop'],
    });
  });

  it('has no first and last moments when nothing was found', () => {
    const timeline = buildTimeline([], []);

    expect(timeline.entries).toEqual([]);
    expect(timeline.summary.firstSeenAt).toBeNull();
    expect(timeline.summary.lastSeenAt).toBeNull();
  });
});
