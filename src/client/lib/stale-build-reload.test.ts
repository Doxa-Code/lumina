import { describe, expect, it } from 'vitest';
import { shouldReloadForStaleBuild, STALE_BUILD_RELOAD_KEY } from './stale-build-reload';

const memory = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
};

describe('reloading when a page of an older build is gone', () => {
  it('reloads, and remembers when, so the new build loads', () => {
    const storage = memory();

    expect(shouldReloadForStaleBuild(storage, 100_000)).toBe(true);
    expect(storage.getItem(STALE_BUILD_RELOAD_KEY)).toBe('100000');
  });

  it('does not reload again right after a reload, so a page that is really broken shows its error instead of looping', () => {
    expect(shouldReloadForStaleBuild(memory({ [STALE_BUILD_RELOAD_KEY]: '100000' }), 105_000)).toBe(false);
  });

  it('reloads again once a while has passed since the last time', () => {
    expect(shouldReloadForStaleBuild(memory({ [STALE_BUILD_RELOAD_KEY]: '100000' }), 200_000)).toBe(true);
  });
});
