import { describe, expect, it } from 'vitest';
import type { AlertDefinition } from '../../../../../../shared/alert-definition.js';
import { Alert } from '../../../domain/alert.js';
import { AlertCheck } from '../../../domain/alert-check.js';
import type { DeliverableChannel } from '../../db/drizzle-notification-channels.js';
import { ChannelAlertNotifier, type AlertNotification } from './channel-alert-notifier.js';

const NOW = new Date('2026-12-08T13:46:00.000Z');
const CHANNELS = ['9b2f0a35-7c55-4d55-8f9e-2a1d0c3b4e5f', '1b2f0a35-7c55-4d55-8f9e-2a1d0c3b4e5f'];

const definition: AlertDefinition = {
  name: 'errors-in-lambda-logs-alert',
  description: '',
  query: { dataset: 'logs', filters: [], calculation: { operator: 'max', field: '@billedDuration' }, groupBy: ['serviceName'] },
  threshold: { operator: '>', value: 500 },
  windowMinutes: 60,
  frequencyMinutes: 10,
  channelIds: CHANNELS,
  severity: 'critical',
};

function firingAlert(): { alert: Alert; check: AlertCheck } {
  const created = Alert.create({ id: 'alert-1', projectId: 'project-1', createdBy: null, definition, now: NOW });
  if (!created.ok) expect.fail(created.error.message);
  const check = AlertCheck.of(definition.threshold, 'max', [
    { group: 'prod-slack-handler', value: 900 },
    { group: 'prod-vortex-command', value: 521 },
    { group: 'prod-logs-alerts-handler', value: 100 },
  ], NOW);
  created.value.record(check);
  return { alert: created.value, check };
}

const slack: DeliverableChannel = { id: CHANNELS[0] ?? '', name: 'alerts', type: 'slack', config: { webhookUrl: 'https://hooks.slack.example/x' } };
const email: DeliverableChannel = { id: CHANNELS[1] ?? '', name: 'oncall', type: 'email', config: { recipients: ['oncall@example.com'] } };

describe('ChannelAlertNotifier', () => {
  it('sends the breach to every enabled channel of the alert, naming the groups past the threshold', async () => {
    const sent: Array<{ type: string; payload: AlertNotification }> = [];
    const asked: Array<{ projectId: string; ids: readonly string[] }> = [];
    const notifier = new ChannelAlertNotifier(
      async (projectId, ids) => {
        asked.push({ projectId, ids });
        return [slack, email];
      },
      async (type, _config, payload) => {
        sent.push({ type, payload });
        return { success: true, message: 'sent' };
      },
      () => {},
    );

    const { alert, check } = firingAlert();
    await notifier.notify(alert, check);

    expect(asked).toEqual([{ projectId: 'project-1', ids: CHANNELS }]);
    expect(sent.map(({ type }) => type)).toEqual(['slack', 'email']);
    expect(sent[0]?.payload).toEqual({
      alertId: 'alert-1',
      alertName: 'errors-in-lambda-logs-alert',
      severity: 'critical',
      state: 'firing',
      value: 900,
      threshold: 500,
      message: 'MAX(@billedDuration) > 500 over the last 60 min: prod-slack-handler = 900, prod-vortex-command = 521',
      triggeredAt: NOW.toISOString(),
      projectId: 'project-1',
    });
  });

  it('reports a channel that could not be reached and still sends to the others', async () => {
    const reported: string[] = [];
    const sent: string[] = [];
    const notifier = new ChannelAlertNotifier(
      async () => [slack, email],
      async (type) => {
        if (type === 'slack') return Promise.reject(new Error('timeout'));
        sent.push(type);
        return { success: false, message: 'mailbox full' };
      },
      (failure) => reported.push(failure),
    );

    const { alert, check } = firingAlert();
    await notifier.notify(alert, check);

    expect(sent).toEqual(['email']);
    // The channels are sent to at the same time, so the failures come in any order.
    expect([...reported].sort()).toEqual([
      'Alert alert-1 not sent to email channel oncall: mailbox full',
      'Alert alert-1 not sent to slack channel alerts: timeout',
    ]);
  });

  it('sends nothing when the alert has no channels', async () => {
    let asked = false;
    const notifier = new ChannelAlertNotifier(async () => { asked = true; return []; }, async () => ({ success: true, message: '' }), () => {});
    const created = Alert.create({ id: 'a', projectId: 'p', createdBy: null, definition: { ...definition, channelIds: [] }, now: NOW });
    if (!created.ok) expect.fail(created.error.message);

    await notifier.notify(created.value, AlertCheck.of(definition.threshold, 'max', [], NOW));
    expect(asked).toBe(false);
  });
});
