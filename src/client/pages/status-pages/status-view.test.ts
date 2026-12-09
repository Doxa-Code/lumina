import { describe, expect, it } from 'vitest';
import { OVERALL_TEXT, statusPageUrl } from './status-view';

describe('status view', () => {
  it('builds the public address and tells the overall status', () => {
    expect(statusPageUrl('https://tracklime.io', 'shop')).toBe('https://tracklime.io/status/shop');
    expect(OVERALL_TEXT.outage).toBe('We are having an outage');
  });
});
