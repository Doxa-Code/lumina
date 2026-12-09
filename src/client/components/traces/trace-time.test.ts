import { describe, expect, it } from 'vitest';
import { spanLogTime, traceRowTime, traceTimestamp } from './trace-time';

describe('trace times, always in UTC', () => {
  it('shows a list row as month, day and time to the second', () => {
    expect(traceRowTime('2026-08-06T15:18:28.618Z')).toBe('Aug 06, 15:18:28');
  });

  it('shows the header of an open trace to the millisecond, marked UTC', () => {
    expect(traceTimestamp('2026-08-06T15:18:28.618Z')).toBe('Aug 06, 15:18:28.618 (UTC)');
  });

  it('pads early hours and single-digit days', () => {
    expect(traceRowTime('2026-01-02T03:04:05.006Z')).toBe('Jan 02, 03:04:05');
    expect(traceTimestamp('2026-01-02T03:04:05.006Z')).toBe('Jan 02, 03:04:05.006 (UTC)');
  });

  it('shows a log of a span as the time to the millisecond', () => {
    expect(spanLogTime('2026-01-02T03:04:05.006Z')).toBe('03:04:05.006');
  });
});
