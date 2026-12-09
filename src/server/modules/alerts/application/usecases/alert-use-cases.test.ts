import { beforeEach, describe, expect, it } from 'vitest';
import type { AlertDefinition, AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import { Alert } from '../../domain/alert.js';
import type { AlertCheck, GroupValue } from '../../domain/alert-check.js';
import { InMemoryAlertRepository } from '../../infra/db/in-memory-alert-repository.js';
import type { AlertNotifier } from './alert-notifier.js';
import type { AlertQueryRunner, QueryPeriod, SeriesPoint } from './alert-query-runner.js';
import { CheckAlert } from './check-alert.js';
import { GetAlert } from './get-alert.js';
import type { NotificationChannels } from './notification-channels.js';
import { RunAlertChecks } from './run-alert-checks.js';
import { SaveAlert } from './save-alert.js';

const NOW = new Date('2026-12-08T13:46:00.000Z');
const PROJECT = 'project-1';
const CHANNEL = '9b2f0a35-7c55-4d55-8f9e-2a1d0c3b4e5f';

const definition = (changes: Partial<AlertDefinition> = {}): AlertDefinition => ({
  name: 'errors-in-lambda-logs-alert',
  description: '',
  query: { dataset: 'logs', filters: [], calculation: { operator: 'max', field: '@billedDuration' }, groupBy: ['serviceName'] },
  threshold: { operator: '>', value: 500 },
  windowMinutes: 60,
  frequencyMinutes: 10,
  channelIds: [],
  severity: 'warning',
  ...changes,
});

class FakeRunner implements AlertQueryRunner {
  totalsAsked: Array<{ projectId: string; query: AlertQueryDefinition; period: QueryPeriod }> = [];
  constructor(public groups: GroupValue[] = [], public points: SeriesPoint[] = []) {}

  async totals(projectId: string, query: AlertQueryDefinition, period: QueryPeriod) {
    this.totalsAsked.push({ projectId, query, period });
    return this.groups;
  }

  async series() {
    return this.points;
  }
}

class FakeNotifier implements AlertNotifier {
  notified: Array<{ alert: Alert; check: AlertCheck }> = [];
  async notify(alert: Alert, check: AlertCheck) {
    this.notified.push({ alert, check });
  }
}

const channels: NotificationChannels = { existingIds: async (_projectId, ids) => ids.filter((id) => id === CHANNEL) };
const clock = { now: () => NOW };
let nextId = 0;
const ids = { next: () => `alert-${++nextId}` };

let alerts: InMemoryAlertRepository;
let runner: FakeRunner;
let notifier: FakeNotifier;
let failures: unknown[];

beforeEach(() => {
  alerts = new InMemoryAlertRepository();
  runner = new FakeRunner();
  notifier = new FakeNotifier();
  failures = [];
});

const saveAlert = () => new SaveAlert(alerts, channels, ids, clock);
const runChecks = () => new RunAlertChecks(alerts, runner, notifier, clock, (failure) => failures.push(failure));

async function storedAlert(changes: Partial<AlertDefinition> = {}): Promise<Alert> {
  const saved = await saveAlert().execute({ projectId: PROJECT, userId: 'user-1', id: null, definition: definition(changes) });
  if (!saved.ok) expect.fail(saved.error.message);
  const alert = await alerts.findById(PROJECT, saved.value.id);
  if (!alert) expect.fail('the alert was not saved');
  return alert;
}

describe('CheckAlert', () => {
  it('runs the query over the window ending now and tells whether it would trigger, without saving anything', async () => {
    runner.groups = [{ group: 'prod-slack-handler', value: 521 }, { group: 'prod-vortex-command', value: 400 }];
    runner.points = [{ time: new Date('2026-12-08T13:34:00.000Z'), values: { 'prod-slack-handler': 521 } }];

    const result = await new CheckAlert(runner, clock).execute({ projectId: PROJECT, definition: definition() });

    if (!result.ok) expect.fail(result.error.message);
    expect(result.value.triggered).toBe(true);
    expect(result.value.groups).toEqual([
      { group: 'prod-slack-handler', value: 521, breached: true },
      { group: 'prod-vortex-command', value: 400, breached: false },
    ]);
    expect(result.value.series).toEqual(runner.points);
    expect(result.value.from).toEqual(new Date('2026-12-08T12:46:00.000Z'));
    expect(result.value.to).toEqual(NOW);
    expect(runner.totalsAsked[0]?.period).toEqual({ from: new Date('2026-12-08T12:46:00.000Z'), to: NOW });
    expect(alerts.all()).toEqual([]);
  });

  it('refuses an invalid definition before running anything', async () => {
    const result = await new CheckAlert(runner, clock).execute({ projectId: PROJECT, definition: definition({ windowMinutes: 0 }) });
    expect(!result.ok && result.error.code).toBe('ALERT_WINDOW_OUT_OF_RANGE');
    expect(runner.totalsAsked).toEqual([]);
  });
});

describe('SaveAlert', () => {
  it('creates an alert in the project', async () => {
    const alert = await storedAlert();
    expect(alert.projectId).toBe(PROJECT);
    expect(alert.definition.name).toBe('errors-in-lambda-logs-alert');
    expect(alert.enabled).toBe(true);
  });

  it('changes the definition of an alert of the project', async () => {
    const alert = await storedAlert();
    const result = await saveAlert().execute({ projectId: PROJECT, userId: 'user-1', id: alert.id, definition: definition({ name: 'renamed' }) });

    expect(result).toEqual({ ok: true, value: { id: alert.id } });
    expect((await alerts.findById(PROJECT, alert.id))?.definition.name).toBe('renamed');
  });

  it('does not find an alert of another project', async () => {
    const alert = await storedAlert();
    const result = await saveAlert().execute({ projectId: 'project-2', userId: 'user-1', id: alert.id, definition: definition() });
    expect(!result.ok && result.error.code).toBe('ALERT_NOT_FOUND');
  });

  it('refuses channels that are not channels of the project', async () => {
    const result = await saveAlert().execute({
      projectId: PROJECT,
      userId: 'user-1',
      id: null,
      definition: definition({ channelIds: [CHANNEL, '00000000-0000-4000-8000-000000000000'] }),
    });
    expect(!result.ok && result.error).toMatchObject({ code: 'NOTIFICATION_CHANNEL_NOT_FOUND', params: { missing: 1 } });
  });

  it('refuses an invalid definition', async () => {
    const result = await saveAlert().execute({ projectId: PROJECT, userId: 'user-1', id: null, definition: definition({ frequencyMinutes: 0 }) });
    expect(!result.ok && result.error.code).toBe('ALERT_FREQUENCY_OUT_OF_RANGE');
  });
});

describe('RunAlertChecks', () => {
  it('checks the due alerts, records each check and notifies the alerts that start firing', async () => {
    const alert = await storedAlert({ channelIds: [CHANNEL] });
    runner.groups = [{ group: 'prod-slack-handler', value: 521 }];

    expect(await runChecks().execute()).toEqual({ checked: 1, triggered: 1 });

    const checked = await alerts.findById(PROJECT, alert.id);
    expect(checked?.state).toBe('firing');
    expect(checked?.lastCheckedAt).toEqual(NOW);
    expect(await alerts.latestChecks(alert.id, 6)).toHaveLength(1);
    expect(alerts.transitionsOf(alert.id)).toEqual(['triggered']);
    expect(notifier.notified.map(({ alert: notified }) => notified.id)).toEqual([alert.id]);
    expect(runner.totalsAsked[0]?.period).toEqual({ from: new Date('2026-12-08T12:46:00.000Z'), to: NOW });
  });

  it('does not notify again while the alert keeps firing, and records when it resolves', async () => {
    const alert = await storedAlert();
    runner.groups = [{ group: '', value: 521 }];
    await runChecks().execute();

    const later = new Date(NOW.getTime() + 10 * 60_000);
    const runLater = () => new RunAlertChecks(alerts, runner, notifier, { now: () => later }, () => {});
    await runLater().execute();
    expect(notifier.notified).toHaveLength(1);

    runner.groups = [{ group: '', value: 1 }];
    const muchLater = new Date(NOW.getTime() + 20 * 60_000);
    await new RunAlertChecks(alerts, runner, notifier, { now: () => muchLater }, () => {}).execute();
    expect(alerts.transitionsOf(alert.id)).toEqual(['triggered', 'resolved']);
    expect(await alerts.latestChecks(alert.id, 6)).toHaveLength(3);
  });

  it('leaves the check to the checker that recorded it first, so a firing alert notifies once', async () => {
    const alert = await storedAlert({ channelIds: [CHANNEL] });
    runner.groups = [{ group: '', value: 521 }];
    const findEnabled = alerts.findEnabled.bind(alerts);
    const readBeforeEitherRecords = await findEnabled();
    alerts.findEnabled = async () => readBeforeEitherRecords.map((read) => Alert.reconstitute(read.snapshot()));

    await runChecks().execute();
    expect(await runChecks().execute()).toEqual({ checked: 0, triggered: 0 });

    expect(notifier.notified).toHaveLength(1);
    expect(alerts.transitionsOf(alert.id)).toEqual(['triggered']);
    expect(await alerts.latestChecks(alert.id, 6)).toHaveLength(1);
  });

  it('skips alerts that are not due yet and alerts that are disabled', async () => {
    await storedAlert();
    const disabled = Alert.reconstitute({ ...(await storedAlert()).snapshot(), id: 'disabled-alert', enabled: false });
    await alerts.save(disabled);

    await runChecks().execute();
    expect(await runChecks().execute()).toEqual({ checked: 0, triggered: 0 });
  });

  it('keeps checking the other alerts when one fails, and reports the failure', async () => {
    await storedAlert();
    await storedAlert();
    let calls = 0;
    runner.totals = async () => {
      calls += 1;
      if (calls === 1) return Promise.reject(new Error('database down'));
      return [];
    };

    expect(await runChecks().execute()).toEqual({ checked: 1, triggered: 0 });
    expect(failures).toHaveLength(1);
  });
});

describe('GetAlert', () => {
  it('gives the alert with its latest checks, newest first', async () => {
    const alert = await storedAlert();
    runner.groups = [{ group: '', value: 521 }];
    await runChecks().execute();

    const result = await new GetAlert(alerts).execute({ projectId: PROJECT, id: alert.id });

    if (!result.ok) expect.fail(result.error.message);
    expect(result.value).toMatchObject({ id: alert.id, state: 'firing', enabled: true, definition: definition() });
    expect(result.value.latestChecks).toEqual([{ checkedAt: NOW, triggered: true, value: 521 }]);
    expect(result.value.history).toEqual([{ event: 'triggered', at: NOW, value: 521 }]);
  });

  it('does not find an alert of another project', async () => {
    const alert = await storedAlert();
    const result = await new GetAlert(alerts).execute({ projectId: 'project-2', id: alert.id });
    expect(!result.ok && result.error.code).toBe('ALERT_NOT_FOUND');
  });
});
