import { describe, expect, it } from 'vitest';
import { isLeft, isRight } from '../../../../shared/either.js';
import { MAX_SERVICE_MAP_DAYS, serviceMapPeriod } from './service-map-period.js';

const at = (iso: string) => new Date(iso);

describe('serviceMapPeriod', () => {
  it('accepts a period that starts before it ends', () => {
    const period = serviceMapPeriod(at('2026-12-08T10:00:00Z'), at('2026-12-08T11:00:00Z'));

    expect(isRight(period) && period.value).toEqual({ from: at('2026-12-08T10:00:00Z'), to: at('2026-12-08T11:00:00Z') });
  });

  it('accepts a period of exactly the longest span', () => {
    expect(isRight(serviceMapPeriod(at('2026-12-01T00:00:00Z'), at('2026-12-08T00:00:00Z')))).toBe(true);
  });

  it.each([
    ['ends before it starts', '2026-12-08T11:00:00Z', '2026-12-08T10:00:00Z'],
    ['starts when it ends', '2026-12-08T10:00:00Z', '2026-12-08T10:00:00Z'],
    ['is longer than the longest span', '2026-12-01T00:00:00Z', '2026-12-08T00:00:01Z'],
  ])('refuses a period that %s', (_case, from, to) => {
    const period = serviceMapPeriod(at(from), at(to));

    expect(isLeft(period) && period.error).toMatchObject({
      kind: 'VALIDATION',
      code: 'SERVICE_MAP_PERIOD_INVALID',
      params: { maxDays: MAX_SERVICE_MAP_DAYS },
    });
  });
});
