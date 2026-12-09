import type { DailyCheckCount } from '../../domain/daily-uptime.js';
import type { CheckOutcome, ProbeResult, UptimeMonitor, UptimeMonitorSnapshot, UptimeTransition } from '../../domain/uptime-monitor.js';
import type { UptimeCheckOutput } from '../dto/uptime-dto.js';

export interface UptimeMonitorRepository {
  findById(projectId: string, id: string): Promise<UptimeMonitor | null>;
  listByProject(projectId: string): Promise<UptimeMonitor[]>;
  /** Monitors of every project whose next check is due, the most overdue first. */
  listDue(now: Date, limit: number): Promise<UptimeMonitor[]>;
  save(monitor: UptimeMonitor): Promise<void>;
  /** False when there was no such monitor in the project. */
  delete(projectId: string, id: string): Promise<boolean>;
}

export interface UptimeCheckLog {
  record(id: string, monitorId: string, outcome: CheckOutcome, at: Date): Promise<void>;
  dailyCounts(monitorIds: readonly string[], from: Date): Promise<Array<DailyCheckCount & { monitorId: string }>>;
  recent(monitorId: string, limit: number): Promise<UptimeCheckOutput[]>;
}

export interface HttpProbe {
  probe(url: string, timeoutMs: number): Promise<ProbeResult>;
}

export interface UptimeNotifier {
  notify(monitor: UptimeMonitorSnapshot, transition: UptimeTransition, outcome: CheckOutcome): Promise<void>;
}
