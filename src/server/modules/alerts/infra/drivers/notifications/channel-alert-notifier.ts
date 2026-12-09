import { calculationTextOf, thresholdTextOf } from '../../../../../../shared/alert-definition.js';
import type { AlertNotifier } from '../../../application/usecases/alert-notifier.js';
import type { Alert } from '../../../domain/alert.js';
import type { AlertCheck } from '../../../domain/alert-check.js';
import type { DeliverableChannel } from '../../db/drizzle-notification-channels.js';

/** What every kind of channel receives about an alert that started firing. */
export interface AlertNotification {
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

export type FindChannels = (projectId: string, ids: readonly string[]) => Promise<DeliverableChannel[]>;
export type SendToChannel = (type: string, config: Record<string, unknown>, payload: AlertNotification) => Promise<{ success: boolean; message: string }>;

/** The message names at most this many groups past the threshold. */
const GROUPS_NAMED = 5;

function messageOf(alert: Alert, check: AlertCheck): string {
  const { query, threshold, windowMinutes } = alert.definition;
  const condition = `${calculationTextOf(query.calculation)} ${thresholdTextOf(threshold)} over the last ${windowMinutes} min`;
  const breached = check.groups.filter((group) => group.breached && group.group !== '');
  if (breached.length === 0) return `${condition}: ${check.worstValue ?? 'no value'}`;
  const named = breached.slice(0, GROUPS_NAMED).map((group) => `${group.group} = ${group.value}`);
  const more = breached.length > GROUPS_NAMED ? ` and ${breached.length - GROUPS_NAMED} more` : '';
  return `${condition}: ${named.join(', ')}${more}`;
}

/** Notifies the enabled channels of the alert, each in its own way (Slack, email, webhook, PagerDuty, Opsgenie). */
export class ChannelAlertNotifier implements AlertNotifier {
  constructor(
    private readonly findChannels: FindChannels,
    private readonly send: SendToChannel,
    private readonly reportFailure: (failure: string) => void,
  ) {}

  async notify(alert: Alert, check: AlertCheck): Promise<void> {
    const { channelIds, name, severity, threshold } = alert.definition;
    if (channelIds.length === 0) return;

    const channels = await this.findChannels(alert.projectId, channelIds);
    const notification: AlertNotification = {
      alertId: alert.id,
      alertName: name,
      severity,
      state: 'firing',
      value: check.worstValue ?? 0,
      threshold: threshold.value,
      message: messageOf(alert, check),
      triggeredAt: check.checkedAt.toISOString(),
      projectId: alert.projectId,
    };

    await Promise.all(
      channels.map(async (channel) => {
        const sent = await this.send(channel.type, channel.config, notification).catch((failure: unknown) => ({
          success: false,
          message: failure instanceof Error ? failure.message : String(failure),
        }));
        if (!sent.success) this.reportFailure(`Alert ${alert.id} not sent to ${channel.type} channel ${channel.name}: ${sent.message}`);
      }),
    );
  }
}
