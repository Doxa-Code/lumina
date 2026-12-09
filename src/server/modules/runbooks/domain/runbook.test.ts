import { describe, expect, it } from 'vitest';
import { Runbook, type RunbookContent } from './runbook.js';

const AT = new Date('2026-12-08T12:00:00Z');
const GROUP = { id: 'g1', title: 'Card declined by issuer', type: 'PaymentError', services: ['checkout'] };
const runbook = (content: Partial<RunbookContent>) => {
  const created = Runbook.create('r1', 'p1', { title: 'Payments', body: 'Call the PSP', errorTextPattern: null, serviceName: null, ...content }, AT);
  return created.ok ? created.value : expect.fail('invalid runbook');
};

describe('Runbook', () => {
  it('matches error groups by text of the title or type, case ignored, and by service', () => {
    expect(runbook({ errorTextPattern: 'CARD DECLINED' }).matches(GROUP)).toBe(true);
    expect(runbook({ errorTextPattern: 'paymenterror' }).matches(GROUP)).toBe(true);
    expect(runbook({ errorTextPattern: 'card', serviceName: 'search' }).matches(GROUP)).toBe(false);
    expect(runbook({ serviceName: 'checkout' }).matches(GROUP)).toBe(true);
  });

  it('matches nothing without rules: it is pinned by hand', () => {
    expect(runbook({}).matches(GROUP)).toBe(false);
  });

  it('refuses an empty body and a pattern shorter than 3 characters', () => {
    const empty = Runbook.create('r1', 'p1', { title: 'x', body: ' ', errorTextPattern: null, serviceName: null }, AT);
    expect(!empty.ok && empty.error.params).toEqual({ field: 'body' });
    const short = Runbook.create('r1', 'p1', { title: 'x', body: 'y', errorTextPattern: 'ab', serviceName: null }, AT);
    expect(!short.ok && short.error.params).toEqual({ field: 'errorTextPattern' });
  });
});
