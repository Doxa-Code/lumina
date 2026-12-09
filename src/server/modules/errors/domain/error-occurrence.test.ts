import { describe, expect, it } from 'vitest';
import { errorOccurrenceOf, signatureOf } from './error-occurrence.js';

const at = new Date('2026-12-08T10:00:00.000Z');
const span = (overrides: Partial<Parameters<typeof errorOccurrenceOf>[0]> = {}) => ({
  serviceName: 'checkout',
  name: 'POST /orders',
  statusMessage: null,
  startTime: at,
  attributes: {},
  events: [],
  ...overrides,
});

describe('error occurrence', () => {
  it('takes the type and message of the exception event of the span', () => {
    const occurrence = errorOccurrenceOf(
      span({ events: [{ name: 'exception', attributes: { 'exception.type': 'TypeError', 'exception.message': 'x is undefined' } }] }),
    );

    expect(occurrence).toEqual({ serviceName: 'checkout', type: 'TypeError', message: 'x is undefined', occurredAt: at });
  });

  it('prefers the exception attributes of the span itself over its events', () => {
    const occurrence = errorOccurrenceOf(
      span({
        attributes: { 'exception.type': 'DatabaseError', 'exception.message': 'deadlock' },
        events: [{ name: 'exception', attributes: { 'exception.type': 'TypeError', 'exception.message': 'x is undefined' } }],
      }),
    );

    expect(occurrence.type).toBe('DatabaseError');
    expect(occurrence.message).toBe('deadlock');
  });

  it('falls back to the status message, then to the span name, as a plain Error', () => {
    expect(errorOccurrenceOf(span({ statusMessage: 'timeout' }))).toMatchObject({ type: 'Error', message: 'timeout' });
    expect(errorOccurrenceOf(span())).toMatchObject({ type: 'Error', message: 'POST /orders' });
  });

  it('reads an unnamed service as unknown', () => {
    expect(errorOccurrenceOf(span({ serviceName: '' })).serviceName).toBe('unknown');
  });

  it('signs occurrences that differ only by ids, timestamps or numbers alike', () => {
    const one = errorOccurrenceOf(span({ statusMessage: 'order 42 of 3f2b8c1e-1d2a-4b5c-9e8f-0a1b2c3d4e5f failed at 1765188000000' }));
    const other = errorOccurrenceOf(span({ statusMessage: 'order 7 of 0a1b2c3d-4e5f-4a5b-8c7d-9e8f7a6b5c4d failed at 1765188999999' }));

    expect(signatureOf(one)).toBe(signatureOf(other));
    expect(signatureOf(one)).toBe('checkout:Error:order <NUM> of <UUID> failed at <TIMESTAMP>');
  });

  it('signs the same message of another service or type apart', () => {
    const base = errorOccurrenceOf(span({ statusMessage: 'boom' }));

    expect(signatureOf(base)).not.toBe(signatureOf({ ...base, serviceName: 'billing' }));
    expect(signatureOf(base)).not.toBe(signatureOf({ ...base, type: 'TypeError' }));
  });
});
