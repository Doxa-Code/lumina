import { describe, expect, it } from 'vitest';
import { summaryPeriod } from './summary-period.js';

const NOW = new Date('2026-12-09T12:00:00Z');

describe('summary period', () => {
  it('reads the last 24 hours when no period is given', () => {
    expect(summaryPeriod(NOW)).toEqual({ from: new Date('2026-12-08T12:00:00Z'), to: NOW });
  });

  it('reads the 24 hours before the end when only the end is given', () => {
    expect(summaryPeriod(NOW, undefined, new Date('2026-12-01T00:00:00Z'))).toEqual({
      from: new Date('2026-11-30T00:00:00Z'),
      to: new Date('2026-12-01T00:00:00Z'),
    });
  });

  it('keeps the period asked for', () => {
    const from = new Date('2026-12-01T00:00:00Z');
    expect(summaryPeriod(NOW, from)).toEqual({ from, to: NOW });
  });
});
