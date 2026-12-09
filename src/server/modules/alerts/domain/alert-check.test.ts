import { describe, expect, it } from 'vitest';
import { AlertCheck, isBreached } from './alert-check.js';

const at = new Date('2026-12-08T13:46:00.000Z');

describe('isBreached', () => {
  it.each([
    ['>', 1, true],
    ['>', 0, false],
    ['>=', 0, true],
    ['<', -1, true],
    ['<=', 1, false],
    ['=', 0, true],
    ['!=', 0, false],
  ] as const)('%s 0 with %d is %s', (operator, value, breached) => {
    expect(isBreached({ operator, value: 0 }, value)).toBe(breached);
  });
});

describe('AlertCheck.of', () => {
  it('triggers when any group breaches the threshold, and tells which groups did', () => {
    const check = AlertCheck.of({ operator: '>', value: 500 }, 'max', [
      { group: 'prod-slack-handler', value: 521 },
      { group: 'prod-vortex-command', value: 300 },
    ], at);

    expect(check.triggered).toBe(true);
    expect(check.groups).toEqual([
      { group: 'prod-slack-handler', value: 521, breached: true },
      { group: 'prod-vortex-command', value: 300, breached: false },
    ]);
    expect(check.checkedAt).toEqual(at);
  });

  it('passes when no group breaches the threshold', () => {
    const check = AlertCheck.of({ operator: '>', value: 600 }, 'max', [{ group: '', value: 521 }], at);
    expect(check.triggered).toBe(false);
  });

  it('counts nothing as zero when the query found no events, so a count can alert on silence', () => {
    const check = AlertCheck.of({ operator: '=', value: 0 }, 'count', [], at);
    expect(check.triggered).toBe(true);
    expect(check.groups).toEqual([{ group: '', value: 0, breached: true }]);
  });

  it('has no value for other calculations when the query found no events, so it passes', () => {
    const check = AlertCheck.of({ operator: '<', value: 100 }, 'avg', [], at);
    expect(check.triggered).toBe(false);
    expect(check.groups).toEqual([]);
  });

  it('keeps the value of the group that breached the threshold the most, for the notification', () => {
    const check = AlertCheck.of({ operator: '<', value: 10 }, 'min', [
      { group: 'a', value: 5 },
      { group: 'b', value: 2 },
      { group: 'c', value: 50 },
    ], at);
    expect(check.worstValue).toBe(2);
  });
});
