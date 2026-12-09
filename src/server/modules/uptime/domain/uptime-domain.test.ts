import { describe, expect, it } from 'vitest';
import { dailyUptime, overallUptime } from './daily-uptime.js';
import { UptimeMonitor, type UptimeMonitorSettings } from './uptime-monitor.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const SETTINGS: UptimeMonitorSettings = {
  name: 'Checkout API',
  url: 'https://api.shop.com/health',
  expectedStatusMin: 200,
  expectedStatusMax: 399,
  intervalSeconds: 60,
  timeoutMs: 10_000,
  shownOnStatusPage: true,
  notificationChannelIds: ['c1', 'c1'],
};
const UP = { up: true, statusCode: 200, responseMs: 80, failureReason: null };
const DOWN = { up: false, statusCode: 503, responseMs: 40, failureReason: 'HTTP 503' };

const monitor = () => {
  const created = UptimeMonitor.create('m1', 'p1', SETTINGS, NOW);
  if (!created.ok) return expect.fail('invalid monitor');
  return created.value;
};

describe('UptimeMonitor', () => {
  it('starts pending, due now, without repeated channels', () => {
    expect(monitor().snapshot()).toMatchObject({ state: 'pending', nextCheckAt: NOW, notificationChannelIds: ['c1'] });
  });

  it('refuses a URL that is not http(s), an interval under a minute and an inverted status range', () => {
    const invalid = (settings: Partial<UptimeMonitorSettings>) => {
      const created = UptimeMonitor.create('m1', 'p1', { ...SETTINGS, ...settings }, NOW);
      return !created.ok && created.error.params.field;
    };
    expect(invalid({ url: 'ftp://shop.com' })).toBe('url');
    expect(invalid({ intervalSeconds: 30 })).toBe('intervalSeconds');
    expect(invalid({ expectedStatusMin: 500, expectedStatusMax: 200 })).toBe('expectedStatus');
  });

  it('goes down after two failures in a row and recovers on the first success', () => {
    const checked = monitor();
    expect(checked.recordCheck(UP, NOW)).toBeNull();
    expect(checked.recordCheck(DOWN, NOW)).toBeNull();
    expect(checked.snapshot().state).toBe('up');
    expect(checked.recordCheck(DOWN, new Date(NOW.getTime() + 60_000))).toBe('went-down');
    expect(checked.recordCheck(DOWN, NOW)).toBeNull();
    expect(checked.recordCheck(UP, NOW)).toBe('recovered');
    expect(checked.snapshot()).toMatchObject({ state: 'up', consecutiveFailures: 0 });
  });

  it('schedules the next check one interval after the last', () => {
    const checked = monitor();
    checked.recordCheck(UP, NOW);
    expect(checked.snapshot().nextCheckAt).toEqual(new Date(NOW.getTime() + 60_000));
  });

  it('checks a new URL from scratch', () => {
    const changed = monitor();
    changed.recordCheck(DOWN, NOW);
    changed.recordCheck(DOWN, NOW);
    changed.change({ ...SETTINGS, url: 'https://api.shop.com/ready' }, NOW);
    expect(changed.snapshot()).toMatchObject({ state: 'pending', consecutiveFailures: 0 });
  });

  it('tells a probe up only with an expected status', () => {
    expect(monitor().outcomeOf({ statusCode: 200, responseMs: 90 })).toEqual({ up: true, statusCode: 200, responseMs: 90, failureReason: null });
    expect(monitor().outcomeOf({ statusCode: 500, responseMs: 9 })).toMatchObject({ up: false, failureReason: 'Unexpected status 500' });
    expect(monitor().outcomeOf({ failure: 'Timed out after 10000 ms', responseMs: 10_000 })).toMatchObject({ up: false, statusCode: null });
  });

  it('expects the statuses of its range', () => {
    expect(monitor().expects(301)).toBe(true);
    expect(monitor().expects(404)).toBe(false);
  });
});

describe('daily uptime', () => {
  it('draws one bar per day, oldest first, empty on days without checks', () => {
    expect(dailyUptime([{ day: '2026-12-08', checks: 4, failures: 1 }], 3, NOW)).toEqual([
      { day: '2026-12-06', uptime: null },
      { day: '2026-12-07', uptime: null },
      { day: '2026-12-08', uptime: 0.75 },
    ]);
  });

  it('weights the overall uptime by checks', () => {
    expect(overallUptime([{ day: 'a', checks: 3, failures: 0 }, { day: 'b', checks: 1, failures: 1 }])).toBe(0.75);
    expect(overallUptime([])).toBeNull();
  });
});
