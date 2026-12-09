import { describe, expect, it } from 'vitest';
import { type LogRecord, withStructuredBody } from './log-record';

const at = new Date('2026-12-08T12:00:00Z');
const record = (body: string, attributes: Record<string, unknown> = {}): LogRecord => ({
  serviceName: 'checkout',
  serviceNamespace: null,
  traceId: null,
  spanId: null,
  timestamp: at,
  observedTimestamp: at,
  severityNumber: 9,
  severityText: 'INFO',
  body,
  attributes,
  resourceAttributes: {},
});

describe('withStructuredBody', () => {
  it('makes the fields of a JSON object body searchable as attributes', () => {
    const structured = withStructuredBody(record('{"msg":"paid","order":{"id":7}}'));
    expect(structured.attributes).toEqual({ msg: 'paid', order: { id: 7 } });
    expect(structured.body).toBe('{"msg":"paid","order":{"id":7}}');
  });

  it('keeps an attribute sent with the log over a body field of the same key', () => {
    expect(withStructuredBody(record('{"user":"a"}', { user: 'b' })).attributes).toEqual({ user: 'b' });
  });

  it('leaves plain text, arrays and broken JSON alone', () => {
    for (const body of ['paid', '[1,2]', '{"broken"']) {
      expect(withStructuredBody(record(body)).attributes).toEqual({});
    }
  });
});
