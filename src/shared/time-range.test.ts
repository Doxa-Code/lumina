import { describe, expect, it } from 'vitest';
import { startOfRange } from './time-range.js';

const NOW = new Date('2026-12-09T12:00:00Z');

describe('startOfRange', () => {
  it('goes back the minutes, hours or days of the range', () => {
    expect(startOfRange('15m', NOW)).toEqual(new Date('2026-12-09T11:45:00Z'));
    expect(startOfRange('6h', NOW)).toEqual(new Date('2026-12-09T06:00:00Z'));
    expect(startOfRange('7d', NOW)).toEqual(new Date('2026-12-02T12:00:00Z'));
  });

  it('takes the last 24 hours for a range it cannot read', () => {
    expect(startOfRange('last week', NOW)).toEqual(new Date('2026-12-08T12:00:00Z'));
  });
});
