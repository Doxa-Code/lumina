import { describe, expect, it } from 'vitest';
import type { ErrorSpanRecord } from '../../domain/error-occurrence-detail.js';
import type { ErrorGroupBriefs, ErrorGroupRecord } from './error-group-briefs.js';
import { GetErrorGroupBrief } from './get-error-group-brief.js';

const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const GROUP: ErrorGroupRecord = {
  id: '6f1d2c3b-0000-4000-8000-0000000000e1',
  title: 'card declined',
  type: 'PaymentError',
  status: 'active',
  services: ['shop'],
  occurrences: 3,
  firstSeenAt: new Date('2026-12-01T10:00:00Z'),
  lastSeenAt: new Date('2026-12-08T10:00:00Z'),
};
const SPAN: ErrorSpanRecord = {
  traceId: 'a'.repeat(32),
  spanId: 'b'.repeat(16),
  serviceName: 'shop',
  serviceVersion: '1.4.0',
  name: 'POST /checkout',
  statusMessage: 'card declined',
  startTime: GROUP.lastSeenAt,
  attributes: { 'enduser.id': 'u-7' },
  resourceAttributes: {},
  events: [],
};

const briefs = (span: ErrorSpanRecord | null): ErrorGroupBriefs => ({
  find: async (projectId, id) => (projectId === PROJECT && id === GROUP.id ? GROUP : null),
  latestErrorSpan: async () => span,
});

describe('GetErrorGroupBrief', () => {
  it('tells the error group with its latest occurrence: who, which release, which trace', async () => {
    const brief = await new GetErrorGroupBrief(briefs(SPAN)).execute({ projectId: PROJECT, errorGroupId: GROUP.id });

    if (!brief.ok) return expect.fail('expected the brief');
    expect(brief.value).toMatchObject({ title: 'card declined', occurrences: 3 });
    expect(brief.value.latestOccurrence).toMatchObject({ traceId: SPAN.traceId, endUser: 'u-7', release: '1.4.0' });
  });

  it('still tells the error group when its spans are gone (retention)', async () => {
    const brief = await new GetErrorGroupBrief(briefs(null)).execute({ projectId: PROJECT, errorGroupId: GROUP.id });

    expect(brief.ok && brief.value.latestOccurrence).toBeNull();
  });

  it('answers not found for an error group of another project', async () => {
    const brief = await new GetErrorGroupBrief(briefs(SPAN)).execute({ projectId: '6f1d2c3b-0000-4000-8000-000000000002', errorGroupId: GROUP.id });

    expect(!brief.ok && brief.error.code).toBe('ERROR_GROUPS_NOT_FOUND');
  });
});
