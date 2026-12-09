import { describe, expect, it } from 'vitest';
import type { TimelineLog, TimelineRequest } from '../../domain/timeline.js';
import { GetTimeline } from './get-timeline.js';
import type { Period, SubjectAttributes, SupportTelemetry } from './support-telemetry.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';

function telemetryWith(requests: TimelineRequest[], logs: TimelineLog[] = []) {
  const asked: Array<{ subject: SubjectAttributes; period: Period; limit: number }> = [];
  const telemetry: SupportTelemetry = {
    requestsOf: async (_projectId, subject, period, limit) => {
      asked.push({ subject, period, limit });
      return requests.slice(0, limit);
    },
    logsOf: async (_projectId, _subject, _period, limit) => logs.slice(0, limit),
    recentEndUsers: async () => [],
  };
  return { telemetry, asked };
}

const request = (minute: number, failed = false): TimelineRequest => ({
  traceId: String(minute).padStart(32, '0'),
  name: 'POST /checkout',
  serviceName: 'shop',
  startedAt: new Date(NOW.getTime() - minute * 60_000),
  durationMs: 80,
  failed,
  statusMessage: failed ? 'card declined' : null,
});

describe('GetTimeline', () => {
  it('looks for the end user in the last 7 days by every attribute that names a person', async () => {
    const { telemetry, asked } = telemetryWith([request(5, true), request(1)]);
    const getTimeline = new GetTimeline(telemetry, { now: () => NOW });

    const timeline = await getTimeline.execute({ projectId: PROJECT, kind: 'end-user', identifier: 'ada@shop.test' });

    expect(timeline.ok).toBe(true);
    expect(asked[0]?.subject).toEqual({ attributeKeys: ['enduser.id', 'user.id', 'enduser.email', 'user.email'], identifier: 'ada@shop.test' });
    expect(asked[0]?.period).toEqual({ from: new Date('2026-12-01T12:00:00Z'), to: NOW });
    expect(timeline.ok && timeline.value.summary.failedRequestCount).toBe(1);
    expect(timeline.ok && timeline.value.truncated).toBe(false);
  });

  it('says the timeline is cut when the period has more than it shows', async () => {
    const many = Array.from({ length: 201 }, (_, minute) => request(minute));
    const getTimeline = new GetTimeline(telemetryWith(many).telemetry, { now: () => NOW });

    const timeline = await getTimeline.execute({ projectId: PROJECT, kind: 'browser-session', identifier: 's-1' });

    expect(timeline.ok && timeline.value.entries).toHaveLength(200);
    expect(timeline.ok && timeline.value.truncated).toBe(true);
  });

  it('refuses a period that ends before it starts or is longer than 31 days', async () => {
    const getTimeline = new GetTimeline(telemetryWith([]).telemetry, { now: () => NOW });

    const backwards = await getTimeline.execute({ projectId: PROJECT, kind: 'end-user', identifier: 'ada', from: NOW, to: new Date('2026-12-01T00:00:00Z') });
    const tooLong = await getTimeline.execute({ projectId: PROJECT, kind: 'end-user', identifier: 'ada', from: new Date('2026-10-01T00:00:00Z'), to: NOW });

    expect(!backwards.ok && backwards.error.code).toBe('TIMELINE_PERIOD_INVALID');
    expect(!tooLong.ok && tooLong.error.code).toBe('TIMELINE_PERIOD_INVALID');
  });

  it('refuses an empty identifier', async () => {
    const getTimeline = new GetTimeline(telemetryWith([]).telemetry, { now: () => NOW });

    const timeline = await getTimeline.execute({ projectId: PROJECT, kind: 'end-user', identifier: ' ' });

    expect(!timeline.ok && timeline.error.code).toBe('TIMELINE_SUBJECT_INVALID');
  });
});
