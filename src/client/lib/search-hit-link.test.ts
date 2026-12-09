import { describe, expect, it } from 'vitest';
import { searchHitLink } from './search-hit-link';

const hit = { title: 'x', detail: null, at: null };

describe('searchHitLink', () => {
  it('opens each hit where the support team reads it', () => {
    expect(searchHitLink({ ...hit, type: 'trace', id: 'a1' })).toBe('/traces/a1');
    expect(searchHitLink({ ...hit, type: 'request', id: 'a2' })).toBe('/traces/a2');
    expect(searchHitLink({ ...hit, type: 'end-user', id: 'ada@shop.test' })).toBe('/end-users/ada%40shop.test');
    expect(searchHitLink({ ...hit, type: 'browser-session', id: 's 1' })).toBe('/sessions/s%201');
    expect(searchHitLink({ ...hit, type: 'service', id: 'payments' })).toBe('/traces?serviceName=payments');
  });

  it('finds an error group by its title, in any status', () => {
    expect(searchHitLink({ ...hit, type: 'error-group', id: 'g1', title: 'Card declined' })).toBe('/errors?search=Card+declined');
  });

  it('opens a log in its trace, or in the logs searched by its text', () => {
    expect(searchHitLink({ ...hit, type: 'log', id: 'l1', traceId: 'abc' })).toBe('/traces/abc');
    expect(searchHitLink({ ...hit, type: 'log', id: 'l1', title: 'disk full', traceId: null })).toBe('/logs?search=disk+full');
  });
});
