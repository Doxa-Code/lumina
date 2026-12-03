import type { Clock } from '../../../application/usecases/clock.js';

interface Window {
  startedAt: number;
  attempts: number;
}

/** Keys kept before the expired windows are swept, so the map cannot grow without end. */
const SWEEP_ABOVE = 10_000;

/** Counts attempts per key in fixed windows, in the memory of this process. */
export class FixedWindowRateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(
    private readonly limit: number,
    private readonly windowSeconds: number,
    private readonly clock: Clock,
  ) {}

  /** Counts an attempt of the key. Answers 0 when it may go on, or the seconds to wait when it is over the limit. */
  attempt(key: string): number {
    const now = this.clock.now().getTime();
    const windowMs = this.windowSeconds * 1000;
    if (this.windows.size > SWEEP_ABOVE) this.sweep(now, windowMs);

    const current = this.windows.get(key);
    if (!current || now - current.startedAt >= windowMs) {
      this.windows.set(key, { startedAt: now, attempts: 1 });
      return 0;
    }
    if (current.attempts < this.limit) {
      current.attempts += 1;
      return 0;
    }
    return Math.ceil((current.startedAt + windowMs - now) / 1000);
  }

  private sweep(now: number, windowMs: number): void {
    for (const [key, window] of this.windows) {
      if (now - window.startedAt >= windowMs) this.windows.delete(key);
    }
  }
}
