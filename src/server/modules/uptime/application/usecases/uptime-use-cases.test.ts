import { describe, expect, it } from 'vitest';
import type { DailyCheckCount } from '../../domain/daily-uptime.js';
import { UptimeMonitor, type CheckOutcome, type UptimeMonitorSettings } from '../../domain/uptime-monitor.js';
import { ListUptimeMonitors } from './list-uptime-monitors.js';
import { RunDueUptimeChecks } from './run-due-uptime-checks.js';
import { DeleteUptimeMonitor, SaveUptimeMonitor } from './save-uptime-monitor.js';
import type { UptimeCheckLog, UptimeMonitorRepository } from './uptime-ports.js';

let now = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => now };
const SETTINGS: UptimeMonitorSettings = {
  name: 'API',
  url: 'https://api.shop.com/health',
  expectedStatusMin: 200,
  expectedStatusMax: 299,
  intervalSeconds: 60,
  timeoutMs: 5000,
  shownOnStatusPage: false,
  notificationChannelIds: ['c1'],
};

function ids() {
  let next = 0;
  return { next: () => `id${++next}` };
}

class MemoryMonitors implements UptimeMonitorRepository {
  readonly saved = new Map<string, UptimeMonitor>();
  async findById(projectId: string, id: string) {
    const found = this.saved.get(id);
    return found && found.projectId === projectId ? UptimeMonitor.restore(found.snapshot()) : null;
  }
  async listByProject(projectId: string) {
    return [...this.saved.values()].filter((monitor) => monitor.projectId === projectId);
  }
  async listDue(at: Date) {
    return [...this.saved.values()].filter((monitor) => monitor.snapshot().nextCheckAt <= at).map((monitor) => UptimeMonitor.restore(monitor.snapshot()));
  }
  async save(monitor: UptimeMonitor) {
    this.saved.set(monitor.id, UptimeMonitor.restore(monitor.snapshot()));
  }
  async delete(projectId: string, id: string) {
    return (await this.findById(projectId, id)) !== null && this.saved.delete(id);
  }
}

class MemoryChecks implements UptimeCheckLog {
  readonly recorded: Array<{ monitorId: string; outcome: CheckOutcome; at: Date }> = [];
  async record(_id: string, monitorId: string, outcome: CheckOutcome, at: Date) {
    this.recorded.push({ monitorId, outcome, at });
  }
  async dailyCounts(): Promise<Array<DailyCheckCount & { monitorId: string }>> {
    return [{ monitorId: 'id1', day: '2026-12-08', checks: 10, failures: 1 }];
  }
  async recent() {
    return [];
  }
}

describe('SaveUptimeMonitor and DeleteUptimeMonitor', () => {
  it('creates a monitor, changes it and deletes it only in its project', async () => {
    const monitors = new MemoryMonitors();
    const save = new SaveUptimeMonitor(monitors, ids(), clock);
    const created = await save.execute({ projectId: 'p1', settings: SETTINGS });
    const changed = await save.execute({ projectId: 'p1', id: 'id1', settings: { ...SETTINGS, name: 'Public API' } });
    const elsewhere = await save.execute({ projectId: 'p2', id: 'id1', settings: SETTINGS });

    expect(created.ok && created.value.id).toBe('id1');
    expect(changed.ok && changed.value.name).toBe('Public API');
    expect(!elsewhere.ok && elsewhere.error.code).toBe('UPTIME_MONITOR_NOT_FOUND');
    expect((await new DeleteUptimeMonitor(monitors).execute({ projectId: 'p2', id: 'id1' })).ok).toBe(false);
    expect((await new DeleteUptimeMonitor(monitors).execute({ projectId: 'p1', id: 'id1' })).ok).toBe(true);
  });
});

describe('RunDueUptimeChecks', () => {
  it('checks the due monitors and notifies once when one goes down and once when it recovers', async () => {
    const monitors = new MemoryMonitors();
    const checks = new MemoryChecks();
    await new SaveUptimeMonitor(monitors, ids(), clock).execute({ projectId: 'p1', settings: SETTINGS });
    const answers = [{ statusCode: 500, responseMs: 5 }, { failure: 'Timed out after 5000 ms', responseMs: 5000 }, { statusCode: 200, responseMs: 30 }];
    const notified: string[] = [];
    const run = new RunDueUptimeChecks(
      monitors,
      checks,
      { probe: async () => answers.shift() ?? { statusCode: 200, responseMs: 1 } },
      { notify: async (monitor, transition) => void notified.push(`${monitor.name} ${transition}`) },
      ids(),
      clock,
    );

    const runs = [];
    for (let minute = 0; minute < 3; minute += 1) {
      runs.push(await run.execute());
      now = new Date(now.getTime() + 60_000);
    }
    await run.execute();
    const notDueYet = await run.execute();

    expect(runs.map((result) => result.checked)).toEqual([1, 1, 1]);
    expect(notified).toEqual(['API went-down', 'API recovered']);
    expect(checks.recorded.map((check) => check.outcome.up)).toEqual([false, false, true, true]);
    expect(notDueYet.checked).toBe(0);
  });
});

describe('ListUptimeMonitors', () => {
  it('gives each monitor its daily uptime bars and overall uptime', async () => {
    const monitors = new MemoryMonitors();
    await new SaveUptimeMonitor(monitors, ids(), clock).execute({ projectId: 'p1', settings: SETTINGS });
    now = new Date('2026-12-08T12:00:00Z');
    const [listed] = await new ListUptimeMonitors(monitors, new MemoryChecks(), clock).execute({ projectId: 'p1', days: 2 });
    expect(listed).toMatchObject({ uptime: 0.9, dailyUptime: [{ day: '2026-12-07', uptime: null }, { day: '2026-12-08', uptime: 0.9 }] });
    expect(await new ListUptimeMonitors(monitors, new MemoryChecks(), clock).execute({ projectId: 'p1', onlyShownOnStatusPage: true })).toEqual([]);
  });
});
