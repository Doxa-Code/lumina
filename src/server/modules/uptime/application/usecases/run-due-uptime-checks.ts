import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import type { UptimeMonitor } from '../../domain/uptime-monitor.js';
import type { UptimeRun } from '../dto/uptime-dto.js';
import type { HttpProbe, UptimeCheckLog, UptimeMonitorRepository, UptimeNotifier } from './uptime-ports.js';

/** At most this many monitors per run; the rest are due in the next one. */
const MONITORS_PER_RUN = 200;
/** Requests in flight at once, so a run of slow URLs does not open hundreds of sockets. */
const CONCURRENCY = 10;

/** Runs every minute: checks the monitors that are due and tells the team when one goes down or recovers. */
export class RunDueUptimeChecks {
  constructor(
    private readonly monitors: UptimeMonitorRepository,
    private readonly checks: UptimeCheckLog,
    private readonly probe: HttpProbe,
    private readonly notifier: UptimeNotifier,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<UptimeRun> {
    const due = await this.monitors.listDue(this.clock.now(), MONITORS_PER_RUN);
    const run: UptimeRun = { checked: 0, wentDown: 0, recovered: 0 };
    for (let start = 0; start < due.length; start += CONCURRENCY) {
      await Promise.all(due.slice(start, start + CONCURRENCY).map((monitor) => this.check(monitor, run)));
    }
    return run;
  }

  private async check(monitor: UptimeMonitor, run: UptimeRun): Promise<void> {
    const { url, timeoutMs } = monitor.snapshot();
    const outcome = monitor.outcomeOf(await this.probe.probe(url, timeoutMs));
    const at = this.clock.now();
    const transition = monitor.recordCheck(outcome, at);
    await this.checks.record(this.ids.next(), monitor.id, outcome, at);
    await this.monitors.save(monitor);
    run.checked += 1;
    if (transition === 'went-down') run.wentDown += 1;
    if (transition === 'recovered') run.recovered += 1;
    if (transition) await this.notifier.notify(monitor.snapshot(), transition, outcome);
  }
}
