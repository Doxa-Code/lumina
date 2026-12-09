import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { LogStore } from './log-store.js';

/** Deletes the logs older than the retention days of their project. Runs once a day. */
export class ApplyLogRetention {
  constructor(
    private readonly store: LogStore,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<{ deleted: number }> {
    return { deleted: await this.store.deleteExpired(this.clock.now()) };
  }
}
