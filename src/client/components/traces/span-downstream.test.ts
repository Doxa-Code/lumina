import { describe, expect, it } from 'vitest';
import { spanDownstream } from './span-downstream';

const span = (spanId: string, parentSpanId: string | null, serviceName = 'shop', durationMs = 10, statusCode = 'OK') => ({
  spanId,
  parentSpanId,
  serviceName,
  name: `op ${spanId}`,
  durationMs,
  statusCode,
});

// root ─┬─ a (payments, 50ms, failed) ── a1 (bank, 40ms, failed)
//       └─ b (mail, 5ms)
const TRACE = [
  span('root', null, 'shop', 100),
  span('a', 'root', 'payments', 50, 'ERROR'),
  span('a1', 'a', 'bank', 40, 'ERROR'),
  span('b', 'root', 'mail', 5),
];

describe('spanDownstream', () => {
  it('counts every span below the span, with the services they touch and how many failed', () => {
    expect(spanDownstream(TRACE, 'root')).toMatchObject({ spanCount: 3, services: ['bank', 'mail', 'payments'], errorCount: 2 });
  });

  it('names the slowest span below', () => {
    expect(spanDownstream(TRACE, 'root').slowest).toMatchObject({ spanId: 'a', durationMs: 50 });
  });

  it('names the deepest failed span below: where the failure started', () => {
    expect(spanDownstream(TRACE, 'root').failureOrigin).toMatchObject({ spanId: 'a1', serviceName: 'bank' });
  });

  it('keeps to the subtree of the span', () => {
    expect(spanDownstream(TRACE, 'a')).toMatchObject({ spanCount: 1, services: ['bank'], errorCount: 1, slowest: { spanId: 'a1' } });
  });

  it('answers nothing below a leaf', () => {
    expect(spanDownstream(TRACE, 'b')).toEqual({ spanCount: 0, services: [], errorCount: 0, slowest: null, failureOrigin: null });
  });

  it('stops at a span that names an ancestor as its child', () => {
    const looped = [span('x', 'y'), span('y', 'x')];

    expect(spanDownstream(looped, 'x').spanCount).toBe(1);
  });
});
