import { describe, expect, it } from 'vitest';
import { activeHrefOf } from './active-nav-item';

const hrefs = ['/', '/services', '/services/map', '/settings', '/settings/api-keys', '/traces'];

describe('activeHrefOf', () => {
  it('picks the most specific item that contains the page', () => {
    expect(activeHrefOf('/settings/api-keys', hrefs)).toBe('/settings/api-keys');
    expect(activeHrefOf('/settings/security', hrefs)).toBe('/settings');
    expect(activeHrefOf('/services/map', hrefs)).toBe('/services/map');
    expect(activeHrefOf('/services', hrefs)).toBe('/services');
  });

  it('keeps the item active on pages below it', () => {
    expect(activeHrefOf('/traces/abc123', hrefs)).toBe('/traces');
  });

  it('matches whole path segments only', () => {
    expect(activeHrefOf('/servicesx', hrefs)).toBeNull();
  });

  it('matches the root only on the root', () => {
    expect(activeHrefOf('/', hrefs)).toBe('/');
    expect(activeHrefOf('/logs', hrefs)).toBeNull();
  });
});
