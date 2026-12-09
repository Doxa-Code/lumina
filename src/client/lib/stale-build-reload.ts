/** Where the time of the last reload for a stale build is kept, for the tab. */
export const STALE_BUILD_RELOAD_KEY = 'tracklime:stale-build-reload';
/** A page that still fails this soon after a reload is broken, not stale: reloading again would loop. */
const RELOAD_INTERVAL_MS = 30_000;

/**
 * After a deploy, a tab opened before it asks for the pages of the old build, which are gone. Reloading brings the
 * new build. Answers whether to reload now, and if so remembers the time.
 */
export function shouldReloadForStaleBuild(storage: Pick<Storage, 'getItem' | 'setItem'>, now: number): boolean {
  const last = Number(storage.getItem(STALE_BUILD_RELOAD_KEY) ?? 0);
  if (now - last < RELOAD_INTERVAL_MS) return false;
  storage.setItem(STALE_BUILD_RELOAD_KEY, String(now));
  return true;
}
