import { NotFoundError } from '../../../../../shared/app-error.js';
import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { type InvalidUptimeMonitorError, UptimeMonitor } from '../../domain/uptime-monitor.js';
import type { SaveUptimeMonitorInput, UptimeMonitorOutput } from '../dto/uptime-dto.js';
import type { UptimeMonitorRepository } from './uptime-ports.js';

export class UptimeMonitorNotFoundError extends NotFoundError<'UPTIME_MONITOR_NOT_FOUND'> {
  constructor() {
    super('UPTIME_MONITOR_NOT_FOUND', 'The uptime monitor does not exist in this project.');
  }
}

export class SaveUptimeMonitor {
  constructor(
    private readonly monitors: UptimeMonitorRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: SaveUptimeMonitorInput): Promise<Either<InvalidUptimeMonitorError | UptimeMonitorNotFoundError, UptimeMonitorOutput>> {
    const now = this.clock.now();
    if (!input.id) {
      const created = UptimeMonitor.create(this.ids.next(), input.projectId, input.settings, now);
      if (isLeft(created)) return created;
      await this.monitors.save(created.value);
      return right(created.value.snapshot());
    }
    const monitor = await this.monitors.findById(input.projectId, input.id);
    if (!monitor) return left(new UptimeMonitorNotFoundError());
    const changed = monitor.change(input.settings, now);
    if (isLeft(changed)) return changed;
    await this.monitors.save(monitor);
    return right(monitor.snapshot());
  }
}

export class DeleteUptimeMonitor {
  constructor(private readonly monitors: UptimeMonitorRepository) {}

  async execute(input: { projectId: string; id: string }): Promise<Either<UptimeMonitorNotFoundError, void>> {
    return (await this.monitors.delete(input.projectId, input.id)) ? right(undefined) : left(new UptimeMonitorNotFoundError());
  }
}
