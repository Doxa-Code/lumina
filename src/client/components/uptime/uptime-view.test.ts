import { describe, expect, it } from 'vitest';
import { formatUptime, uptimeTone } from './uptime-view';

describe('uptime view', () => {
  it('colors a day by its uptime', () => {
    expect(uptimeTone(null)).toBe('none');
    expect(uptimeTone(1)).toBe('good');
    expect(uptimeTone(0.97)).toBe('warning');
    expect(uptimeTone(0.5)).toBe('bad');
  });

  it('formats the uptime with two decimals below 100%', () => {
    expect(formatUptime(1)).toBe('100%');
    expect(formatUptime(0.99876)).toBe('99.88%');
    expect(formatUptime(null)).toBe('No data');
  });
});
