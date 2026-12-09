import { describe, expect, it } from 'vitest';
import { tallyOfIdentical } from './error-tally.js';

const identical = (message: string, serviceName: string, count: number, first: string, last: string) => ({
  serviceName,
  type: 'Error',
  message,
  count,
  firstSeenAt: new Date(first),
  lastSeenAt: new Date(last),
});

describe('error tally of identical occurrences', () => {
  it('adds up the counts and takes the first and last time, the services and the wording of the first', () => {
    const tally = tallyOfIdentical([
      identical('order 2 failed', 'checkout', 3, '2026-12-08T11:00:00Z', '2026-12-08T15:00:00Z'),
      identical('order 1 failed', 'billing', 2, '2026-12-08T10:00:00Z', '2026-12-08T12:00:00Z'),
    ]);

    expect(tally).toEqual({
      count: 5,
      firstSeenAt: new Date('2026-12-08T10:00:00Z'),
      lastSeenAt: new Date('2026-12-08T15:00:00Z'),
      services: ['billing', 'checkout'],
      firstType: 'Error',
      firstMessage: 'order 1 failed',
    });
  });
});
