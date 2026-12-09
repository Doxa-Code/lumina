import type { DailyUptime } from '../../domain/daily-uptime.js';
import type { UptimeMonitorSettings, UptimeMonitorSnapshot } from '../../domain/uptime-monitor.js';

export interface SaveUptimeMonitorInput {
  projectId: string;
  /** Absent to create a monitor. */
  id?: string;
  settings: UptimeMonitorSettings;
}

export type UptimeMonitorOutput = UptimeMonitorSnapshot;

export interface UptimeMonitorWithHistory extends UptimeMonitorSnapshot {
  dailyUptime: DailyUptime[];
  /** Over the days of dailyUptime; null without checks. */
  uptime: number | null;
}

export interface UptimeCheckOutput {
  checkedAt: Date;
  up: boolean;
  statusCode: number | null;
  responseMs: number | null;
  failureReason: string | null;
}

export interface UptimeRun {
  checked: number;
  wentDown: number;
  recovered: number;
}
