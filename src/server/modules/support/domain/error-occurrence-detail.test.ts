import { describe, expect, it } from 'vitest';
import { type ErrorSpanRecord, errorOccurrenceDetailOf } from './error-occurrence-detail';

const span = (overrides: Partial<ErrorSpanRecord>): ErrorSpanRecord => ({
  traceId: 'a'.repeat(32),
  spanId: 'b'.repeat(16),
  serviceName: 'shop',
  serviceVersion: null,
  name: 'POST /checkout',
  statusMessage: null,
  startTime: new Date('2026-12-08T10:00:00Z'),
  attributes: {},
  resourceAttributes: {},
  events: [],
  ...overrides,
});

describe('errorOccurrenceDetailOf', () => {
  it('reads the exception from the exception event when the span has no exception attributes', () => {
    const detail = errorOccurrenceDetailOf(
      span({
        events: [{ name: 'exception', attributes: { 'exception.type': 'TypeError', 'exception.message': 'x is undefined', 'exception.stacktrace': 'at cart.js:10' } }],
      }),
    );

    expect(detail).toMatchObject({ type: 'TypeError', message: 'x is undefined', stackTrace: 'at cart.js:10' });
  });

  it('falls back to the status message, then to the span name, for the message', () => {
    expect(errorOccurrenceDetailOf(span({ statusMessage: 'card declined' })).message).toBe('card declined');
    expect(errorOccurrenceDetailOf(span({})).message).toBe('POST /checkout');
  });

  it('names the end user, the browser session and the release, from the span or its resource', () => {
    const detail = errorOccurrenceDetailOf(
      span({ attributes: { 'user.email': 'ada@shop.test', 'session.id': 's-1' }, resourceAttributes: { 'service.version': '1.4.0' } }),
    );

    expect(detail).toMatchObject({ endUser: 'ada@shop.test', sessionId: 's-1', release: '1.4.0' });
  });
});
