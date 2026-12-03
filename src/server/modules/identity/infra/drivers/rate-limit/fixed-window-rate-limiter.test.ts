import { describe, expect, it } from 'vitest';
import { FixedWindowRateLimiter } from './fixed-window-rate-limiter.js';

function setup(limit = 3, windowSeconds = 60) {
  let now = new Date('2026-12-03T10:00:00.000Z');
  const limiter = new FixedWindowRateLimiter(limit, windowSeconds, { now: () => now });
  const waitSeconds = (seconds: number) => {
    now = new Date(now.getTime() + seconds * 1000);
  };
  return { limiter, waitSeconds };
}

describe('FixedWindowRateLimiter', () => {
  it('lets through up to the limit in a window, then says how long to wait', () => {
    const { limiter, waitSeconds } = setup();

    expect([limiter.attempt('a'), limiter.attempt('a'), limiter.attempt('a')]).toEqual([0, 0, 0]);
    waitSeconds(20);
    expect(limiter.attempt('a')).toBe(40);
  });

  it('counts each key on its own', () => {
    const { limiter } = setup(1);

    expect(limiter.attempt('a')).toBe(0);
    expect(limiter.attempt('b')).toBe(0);
    expect(limiter.attempt('a')).toBeGreaterThan(0);
  });

  it('starts counting again once the window is over', () => {
    const { limiter, waitSeconds } = setup(1);
    limiter.attempt('a');
    waitSeconds(60);

    expect(limiter.attempt('a')).toBe(0);
  });
});
