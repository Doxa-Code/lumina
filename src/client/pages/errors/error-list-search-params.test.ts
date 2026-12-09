import { describe, expect, it } from 'vitest';
import { serializeErrorListSearchParams } from './error-list-search-params';

describe('error list search params', () => {
  it('leaves the defaults out of the URL', () => {
    expect(serializeErrorListSearchParams('/errors', { status: 'active', sort: 'last-seen', page: 1, search: '', service: null })).toBe('/errors');
  });

  it('keeps the tab, service, search, sort and page in the URL', () => {
    expect(serializeErrorListSearchParams('/errors', { status: 'ignored', service: 'checkout', search: 'timeout', sort: 'events', page: 3 })).toBe(
      '/errors?status=ignored&service=checkout&search=timeout&sort=events&page=3',
    );
  });
});
