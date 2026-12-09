import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export type UptimeState = 'pending' | 'up' | 'down';

export type UptimeMonitorField = 'name' | 'url' | 'expectedStatus' | 'intervalSeconds' | 'timeoutMs' | 'notificationChannelIds';

export class InvalidUptimeMonitorError extends ValidationError<'UPTIME_MONITOR_INVALID'> {
  constructor(field: UptimeMonitorField) {
    super('UPTIME_MONITOR_INVALID', `The uptime monitor ${field} is invalid.`, { field });
  }
}

/** A monitor goes down only after this many failed checks in a row: one blip does not page anyone. */
export const FAILURES_TO_GO_DOWN = 2;
export const MIN_INTERVAL_SECONDS = 60;
export const MAX_INTERVAL_SECONDS = 3600;

export interface UptimeMonitorSettings {
  name: string;
  url: string;
  expectedStatusMin: number;
  expectedStatusMax: number;
  intervalSeconds: number;
  timeoutMs: number;
  shownOnStatusPage: boolean;
  notificationChannelIds: string[];
}

export interface UptimeMonitorSnapshot extends UptimeMonitorSettings {
  id: string;
  projectId: string;
  state: UptimeState;
  consecutiveFailures: number;
  lastCheckedAt: Date | null;
  nextCheckAt: Date;
  stateChangedAt: Date | null;
  createdAt: Date;
}

/** What one check found: up when the URL answered in time with an expected status. */
export interface CheckOutcome {
  up: boolean;
  statusCode: number | null;
  responseMs: number | null;
  failureReason: string | null;
}

/** What requesting the URL gave: a response, or a failure (timeout, DNS, refused connection, TLS). */
export type ProbeResult = { statusCode: number; responseMs: number } | { failure: string; responseMs: number };

/** A change of state worth telling the team about. */
export type UptimeTransition = 'went-down' | 'recovered';

function validSettings(settings: UptimeMonitorSettings): Either<InvalidUptimeMonitorError, UptimeMonitorSettings> {
  const name = settings.name.trim();
  const url = settings.url.trim();
  if (name.length === 0 || name.length > 255) return left(new InvalidUptimeMonitorError('name'));
  if (!/^https?:\/\/[^\s/]+/i.test(url) || url.length > 2000) return left(new InvalidUptimeMonitorError('url'));
  const { expectedStatusMin: min, expectedStatusMax: max } = settings;
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 100 || max > 599 || min > max) return left(new InvalidUptimeMonitorError('expectedStatus'));
  if (!Number.isInteger(settings.intervalSeconds) || settings.intervalSeconds < MIN_INTERVAL_SECONDS || settings.intervalSeconds > MAX_INTERVAL_SECONDS) {
    return left(new InvalidUptimeMonitorError('intervalSeconds'));
  }
  if (!Number.isInteger(settings.timeoutMs) || settings.timeoutMs < 1000 || settings.timeoutMs > 30_000) return left(new InvalidUptimeMonitorError('timeoutMs'));
  if (settings.notificationChannelIds.length > 10) return left(new InvalidUptimeMonitorError('notificationChannelIds'));
  return right({ ...settings, name, url, notificationChannelIds: [...new Set(settings.notificationChannelIds)] });
}

/** A URL checked from Tracklime every interval: is the application answering? */
export class UptimeMonitor {
  private constructor(private props: UptimeMonitorSnapshot) {}

  static create(id: string, projectId: string, settings: UptimeMonitorSettings, now: Date): Either<InvalidUptimeMonitorError, UptimeMonitor> {
    const valid = validSettings(settings);
    if (!valid.ok) return valid;
    return right(
      new UptimeMonitor({
        ...valid.value,
        id,
        projectId,
        state: 'pending',
        consecutiveFailures: 0,
        lastCheckedAt: null,
        nextCheckAt: now,
        stateChangedAt: null,
        createdAt: now,
      }),
    );
  }

  static restore(snapshot: UptimeMonitorSnapshot): UptimeMonitor {
    return new UptimeMonitor({ ...snapshot, notificationChannelIds: [...snapshot.notificationChannelIds] });
  }

  get id(): string {
    return this.props.id;
  }

  get projectId(): string {
    return this.props.projectId;
  }

  /** New settings; a new URL is checked again from scratch. */
  change(settings: UptimeMonitorSettings, now: Date): Either<InvalidUptimeMonitorError, void> {
    const valid = validSettings(settings);
    if (!valid.ok) return valid;
    const urlChanged = valid.value.url !== this.props.url;
    this.props = {
      ...this.props,
      ...valid.value,
      ...(urlChanged ? { state: 'pending' as const, consecutiveFailures: 0, stateChangedAt: null } : {}),
      nextCheckAt: now,
    };
    return right(undefined);
  }

  /** Whether a response status counts as the application answering. */
  expects(statusCode: number): boolean {
    return statusCode >= this.props.expectedStatusMin && statusCode <= this.props.expectedStatusMax;
  }

  /** The outcome of a probe: up only with an expected status. */
  outcomeOf(result: ProbeResult): CheckOutcome {
    if ('failure' in result) return { up: false, statusCode: null, responseMs: result.responseMs, failureReason: result.failure };
    const up = this.expects(result.statusCode);
    return { up, statusCode: result.statusCode, responseMs: result.responseMs, failureReason: up ? null : `Unexpected status ${result.statusCode}` };
  }

  /** Takes in a check and tells whether the monitor went down or recovered with it. */
  recordCheck(outcome: CheckOutcome, at: Date): UptimeTransition | null {
    const before = this.props.state;
    const consecutiveFailures = outcome.up ? 0 : this.props.consecutiveFailures + 1;
    const state: UptimeState = outcome.up ? 'up' : consecutiveFailures >= FAILURES_TO_GO_DOWN ? 'down' : before;
    this.props = {
      ...this.props,
      state,
      consecutiveFailures,
      lastCheckedAt: at,
      nextCheckAt: new Date(at.getTime() + this.props.intervalSeconds * 1000),
      stateChangedAt: state !== before ? at : this.props.stateChangedAt,
    };
    if (state === 'down' && before !== 'down') return 'went-down';
    if (state === 'up' && before === 'down') return 'recovered';
    return null;
  }

  snapshot(): UptimeMonitorSnapshot {
    return { ...this.props, notificationChannelIds: [...this.props.notificationChannelIds] };
  }
}
