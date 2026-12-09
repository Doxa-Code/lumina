import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { dailyUptime, overallUptime } from '../../domain/daily-uptime.js';
import type { UptimeCheckOutput, UptimeMonitorWithHistory } from '../dto/uptime-dto.js';
import type { UptimeCheckLog, UptimeMonitorRepository } from './uptime-ports.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_CHECKS = 50;

/** The monitors of a project with one uptime bar per day: 30 days on the screen, 90 on a status page. */
export class ListUptimeMonitors {
  constructor(
    private readonly monitors: UptimeMonitorRepository,
    private readonly checks: UptimeCheckLog,
    private readonly clock: Clock,
  ) {}

  async execute(input: { projectId: string; days?: number; onlyShownOnStatusPage?: boolean }): Promise<UptimeMonitorWithHistory[]> {
    const days = input.days ?? 30;
    const now = this.clock.now();
    const monitors = (await this.monitors.listByProject(input.projectId))
      .map((monitor) => monitor.snapshot())
      .filter((monitor) => !input.onlyShownOnStatusPage || monitor.shownOnStatusPage);
    if (monitors.length === 0) return [];
    const from = new Date(Date.parse(now.toISOString().slice(0, 10)) - (days - 1) * DAY_MS);
    const counts = await this.checks.dailyCounts(
      monitors.map((monitor) => monitor.id),
      from,
    );
    return monitors.map((monitor) => {
      const own = counts.filter((count) => count.monitorId === monitor.id);
      return { ...monitor, dailyUptime: dailyUptime(own, days, now), uptime: overallUptime(own) };
    });
  }
}

export class ListUptimeChecks {
  constructor(private readonly monitors: UptimeMonitorRepository, private readonly checks: UptimeCheckLog) {}

  async execute(input: { projectId: string; monitorId: string }): Promise<UptimeCheckOutput[]> {
    const monitor = await this.monitors.findById(input.projectId, input.monitorId);
    return monitor ? this.checks.recent(monitor.id, RECENT_CHECKS) : [];
  }
}
