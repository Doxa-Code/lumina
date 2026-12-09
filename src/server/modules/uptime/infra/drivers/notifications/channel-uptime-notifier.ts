import type { UptimeNotifier } from '../../../application/usecases/uptime-ports.js';
import type { CheckOutcome, UptimeMonitorSnapshot, UptimeTransition } from '../../../domain/uptime-monitor.js';

/** What the notification channels (Slack, email, webhook, PagerDuty, Opsgenie) receive, the same shape as an alert. */
export interface UptimeNotification {
  alertId: string;
  alertName: string;
  severity: string;
  state: string;
  value: number;
  threshold: number;
  message: string;
  triggeredAt: string;
  projectId: string;
}

export interface UptimeChannel {
  type: string;
  config: unknown;
}

export type FindUptimeChannels = (projectId: string, ids: readonly string[]) => Promise<UptimeChannel[]>;
export type SendUptimeNotification = (type: string, config: Record<string, unknown>, payload: UptimeNotification) => Promise<{ success: boolean; message: string }>;

export function uptimeNotificationOf(monitor: UptimeMonitorSnapshot, transition: UptimeTransition, outcome: CheckOutcome, at: Date): UptimeNotification {
  const down = transition === 'went-down';
  return {
    alertId: monitor.id,
    alertName: `Uptime: ${monitor.name}`,
    severity: down ? 'critical' : 'info',
    state: down ? 'firing' : 'resolved',
    value: outcome.statusCode ?? 0,
    threshold: 0,
    message: down
      ? `${monitor.url} is down: ${outcome.failureReason ?? 'no answer'}`
      : `${monitor.url} is up again (HTTP ${outcome.statusCode ?? '?'} in ${outcome.responseMs ?? '?'} ms)`,
    triggeredAt: at.toISOString(),
    projectId: monitor.projectId,
  };
}

/** Tells the channels of the monitor that it went down or recovered. A channel that fails is reported, not retried. */
export class ChannelUptimeNotifier implements UptimeNotifier {
  constructor(
    private readonly findChannels: FindUptimeChannels,
    private readonly send: SendUptimeNotification,
    private readonly reportFailure: (failure: string) => void,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async notify(monitor: UptimeMonitorSnapshot, transition: UptimeTransition, outcome: CheckOutcome): Promise<void> {
    if (monitor.notificationChannelIds.length === 0) return;
    const notification = uptimeNotificationOf(monitor, transition, outcome, this.now());
    const channels = await this.findChannels(monitor.projectId, monitor.notificationChannelIds);
    await Promise.all(
      channels.map(async (channel) => {
        const sent = await this.send(channel.type, (channel.config ?? {}) as Record<string, unknown>, notification);
        if (!sent.success) this.reportFailure(`[Uptime] ${channel.type} not notified about ${monitor.name}: ${sent.message}`);
      }),
    );
  }
}
