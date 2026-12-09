import { describe, expect, it } from 'vitest';
import { otlpAttributes, toOtlpLogs, toOtlpTraces } from './otlp';
import { Breadcrumbs, continueSession, describeElement, describeError, propagatesTraceTo, randomHex, SESSION_IDLE_MS, traceparentOf } from './sdk-helpers';

describe('OTLP of the browser SDK', () => {
  it('types attributes and leaves out the empty ones', () => {
    expect(otlpAttributes({ a: 'x', b: 2, c: 1.5, d: true, e: undefined, f: null })).toEqual([
      { key: 'a', value: { stringValue: 'x' } },
      { key: 'b', value: { intValue: '2' } },
      { key: 'c', value: { doubleValue: 1.5 } },
      { key: 'd', value: { boolValue: true } },
    ]);
  });

  it('sends an error as a failed span with the exception event the error groups read', () => {
    const traces = toOtlpTraces({ 'service.name': 'shop-web' }, [
      {
        traceId: 'a'.repeat(32),
        spanId: 'b'.repeat(16),
        name: 'TypeError: x',
        kind: 'internal',
        startMs: 1000,
        endMs: 1000,
        attributes: { 'session.id': 's1' },
        failed: true,
        error: { type: 'TypeError', message: 'x', stack: 'TypeError: x\n    at f (https://shop.com/a.js:1:2)' },
      },
    ]);
    const span = traces.resourceSpans[0]!.scopeSpans[0]!.spans[0]!;
    expect(span).toMatchObject({ startTimeUnixNano: '1000000000', status: { code: 2, message: 'x' }, kind: 1 });
    expect(span.events[0]).toMatchObject({ name: 'exception', attributes: expect.arrayContaining([{ key: 'exception.type', value: { stringValue: 'TypeError' } }]) });
  });

  it('sends logs with the OpenTelemetry severity numbers', () => {
    const logs = toOtlpLogs({}, [{ timeMs: 1, severity: 'warn', message: 'slow', attributes: {} }]);
    expect(logs.resourceLogs[0]!.scopeLogs[0]!.logRecords[0]).toMatchObject({ severityNumber: 13, severityText: 'WARN', body: { stringValue: 'slow' } });
  });
});

describe('browser SDK helpers', () => {
  it('makes hex ids and the traceparent header', () => {
    expect(randomHex(4, (array) => array.fill(171))).toBe('abababab');
    expect(traceparentOf('a'.repeat(32), 'b'.repeat(16))).toBe(`00-${'a'.repeat(32)}-${'b'.repeat(16)}-01`);
  });

  it('describes errors, strings and other thrown values', () => {
    expect(describeError(new TypeError('boom'))).toMatchObject({ type: 'TypeError', message: 'boom' });
    expect(describeError('plain')).toEqual({ type: 'Error', message: 'plain', stack: null });
    expect(describeError({ code: 1 })).toEqual({ type: 'Error', message: '{"code":1}', stack: null });
  });

  it('propagates the trace to the page origin and to the listed origins only', () => {
    const page = 'https://shop.com';
    expect(propagatesTraceTo('/api/cart', page, [])).toBe(true);
    expect(propagatesTraceTo('https://api.shop.com/cart', page, [])).toBe(false);
    expect(propagatesTraceTo('https://api.shop.com/cart', page, ['https://api.shop.com'])).toBe(true);
    expect(propagatesTraceTo('https://cdn.other.com/x', page, [/api\.shop\.com/])).toBe(false);
  });

  it('keeps the last breadcrumbs only', () => {
    const breadcrumbs = new Breadcrumbs(2);
    ['a', 'b', 'c'].forEach((message, at) => breadcrumbs.add({ at, category: 'click', message }));
    expect(breadcrumbs.list().map((item) => item.message)).toEqual(['b', 'c']);
  });

  it('continues a session in use and starts a new one after 30 idle minutes', () => {
    const stored = { id: 's1', lastActivityAt: 0 };
    expect(continueSession(stored, 1000, () => 's2')).toEqual({ id: 's1', lastActivityAt: 1000 });
    expect(continueSession(stored, SESSION_IDLE_MS, () => 's2')).toEqual({ id: 's2', lastActivityAt: SESSION_IDLE_MS });
    expect(continueSession(null, 5, () => 's3').id).toBe('s3');
  });

  it('describes a clicked element by id or text', () => {
    expect(describeElement({ tagName: 'BUTTON', id: 'pay' })).toBe('button#pay');
    expect(describeElement({ tagName: 'A', textContent: '  Go to\n cart ' })).toBe('a "Go to cart"');
  });
});
