import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AlertDefinition, AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import { logRow, metricRow, openTestTelemetryDatabase, spanRow, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { Alert } from '../../domain/alert.js';
import { AlertCheck } from '../../domain/alert-check.js';
import { ClickHouseAlertQueryRunner } from './clickhouse-alert-query-runner.js';
import { DrizzleAlertRepository } from './drizzle-alert-repository.js';
import { DrizzleNotificationChannels } from './drizzle-notification-channels.js';

/** The tests never write to `public`: they copy the table structure to this schema and drop it at the end. */
const TEST_SCHEMA = 'tracklime_test';
const TABLES = ['alerts_extended', 'alert_history', 'alert_checks', 'notification_channels'];

const PROJECT = '6f1c0b4e-2a8d-4c3b-9e7f-1a2b3c4d5e6f';
const OTHER_PROJECT = '0a9b8c7d-6e5f-4a3b-8c2d-1e0f9a8b7c6d';
const NOW = new Date('2026-12-08T13:46:00.000Z');
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);
const lastHour = { from: minutesAgo(60), to: NOW };

let sql: postgres.Sql;
let telemetry: TestTelemetryDatabase;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();

  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of TABLES) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
  telemetry = await openTestTelemetryDatabase('alerts');
});

afterAll(async () => {
  await telemetry.drop();
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TABLES.map((table) => `${TEST_SCHEMA}.${table}`).join(', ')}`);
  await telemetry.truncate();
});

const definition = (changes: Partial<AlertDefinition> = {}): AlertDefinition => ({
  name: 'billed-duration',
  description: 'Lambda billed duration',
  query: { dataset: 'traces', filters: [], calculation: { operator: 'max', field: '@billedDuration' }, groupBy: ['serviceName'] },
  threshold: { operator: '>', value: 500 },
  windowMinutes: 60,
  frequencyMinutes: 10,
  channelIds: [],
  severity: 'warning',
  ...changes,
});

function newAlert(id: string, changes: Partial<AlertDefinition> = {}): Alert {
  const created = Alert.create({ id, projectId: PROJECT, createdBy: null, definition: definition(changes), now: minutesAgo(30) });
  if (!created.ok) expect.fail(created.error.message);
  return created.value;
}

describe('DrizzleAlertRepository', () => {
  const repository = () => new DrizzleAlertRepository(drizzle(sql));
  const ALERT = '1d2e3f40-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
  const recordOn = (alert: Alert, check: AlertCheck, checkedBefore: Date | null) => {
    alert.record(check);
    return repository().recordCheck(alert, check, checkedBefore);
  };

  it('stores an alert and finds it in its project only', async () => {
    await repository().save(newAlert(ALERT));

    const found = await repository().findById(PROJECT, ALERT);
    expect(found?.snapshot()).toEqual(newAlert(ALERT).snapshot());
    expect(await repository().findById(OTHER_PROJECT, ALERT)).toBeNull();
    expect((await repository().findEnabled()).map((alert) => alert.id)).toEqual([ALERT]);
  });

  it('changes the definition without touching the state the checks wrote, nor whether the alert is enabled', async () => {
    await repository().save(newAlert(ALERT));
    const checked = await repository().findById(PROJECT, ALERT);
    const check = AlertCheck.of({ operator: '>', value: 500 }, 'max', [{ group: 'a', value: 900 }], minutesAgo(5));
    if (checked) await recordOn(checked, check, null);
    await sql.unsafe(`UPDATE ${TEST_SCHEMA}.alerts_extended SET enabled = false`);

    // The page saves a copy read before the check: its state is stale, its definition is new.
    const stale = newAlert(ALERT);
    stale.define(definition({ name: 'renamed', windowMinutes: 15 }), minutesAgo(1));
    await repository().save(stale);

    const saved = (await repository().findById(PROJECT, ALERT))?.snapshot();
    expect(saved).toMatchObject({ state: 'firing', enabled: false, lastCheckedAt: minutesAgo(5), lastTriggeredAt: minutesAgo(5) });
    expect(saved?.definition).toMatchObject({ name: 'renamed', windowMinutes: 15 });
  });

  it('gives the latest checks newest first, and drops the checks older than a week', async () => {
    const alert = newAlert(ALERT);
    await repository().save(alert);
    const checkAt = (at: Date, value: number) => AlertCheck.of({ operator: '>', value: 500 }, 'max', [{ group: 'svc', value }], at);

    const weekAgo = new Date(NOW.getTime() - 8 * 24 * 60 * 60_000);
    await recordOn(alert, checkAt(weekAgo, 1), null);
    await recordOn(alert, checkAt(minutesAgo(10), 600), weekAgo);
    await recordOn(alert, checkAt(NOW, 100), minutesAgo(10));

    const checks = await repository().latestChecks(ALERT, 6);
    expect(checks.map((check) => [check.checkedAt, check.triggered, check.worstValue])).toEqual([
      [NOW, false, 100],
      [minutesAgo(10), true, 600],
    ]);
    expect(checks[1]?.groups).toEqual([{ group: 'svc', value: 600, breached: true }]);
  });

  it('records a check only over the check it was read after, and tells whether it did', async () => {
    await repository().save(newAlert(ALERT));
    const check = (at: Date) => AlertCheck.of({ operator: '>', value: 500 }, 'max', [{ group: 'a', value: 900 }], at);
    const first = await repository().findById(PROJECT, ALERT);
    const second = await repository().findById(PROJECT, ALERT);
    if (!first || !second) expect.fail('the alert was not stored');

    expect(await recordOn(first, check(minutesAgo(1)), null)).toBe(true);
    expect(await recordOn(second, check(NOW), null)).toBe(false);

    expect((await repository().findById(PROJECT, ALERT))?.lastCheckedAt).toEqual(minutesAgo(1));
    expect(await repository().latestChecks(ALERT, 6)).toHaveLength(1);
  });

  it('matches the check it was read after to the millisecond, however finely it was stored', async () => {
    await repository().save(newAlert(ALERT));
    await sql.unsafe(`UPDATE ${TEST_SCHEMA}.alerts_extended SET last_evaluated_at = '${minutesAgo(5).toISOString().replace('Z', '123Z')}'`);
    const alert = await repository().findById(PROJECT, ALERT);
    if (!alert?.lastCheckedAt) expect.fail('the alert was not stored');

    const check = AlertCheck.of({ operator: '>', value: 500 }, 'max', [], NOW);
    expect(await recordOn(alert, check, alert.lastCheckedAt)).toBe(true);
  });

  it('records the transitions in the history of the alert', async () => {
    const alert = newAlert(ALERT);
    await repository().save(alert);
    await repository().recordTransition(alert, { event: 'triggered', at: minutesAgo(10), value: 600 });
    await repository().recordTransition(alert, { event: 'resolved', at: NOW, value: null });

    expect(await repository().latestTransitions(ALERT, 20)).toEqual([
      { event: 'resolved', at: NOW, value: null },
      { event: 'triggered', at: minutesAgo(10), value: 600 },
    ]);
  });

  it('reads an alert of the older alerting as the closest alert query', async () => {
    await sql.unsafe(`
      INSERT INTO ${TEST_SCHEMA}.alerts_extended (id, project_id, name, data_source, query_config, condition_type, threshold, evaluation_interval)
      VALUES ('${ALERT}', '${PROJECT}', 'Slow checkout', 'trace', '{"serviceName":"checkout","metricType":"latency"}', 'above', '{"value":300}', 120)
    `);

    expect((await repository().findById(PROJECT, ALERT))?.definition).toMatchObject({
      query: { dataset: 'traces', filters: [{ field: 'serviceName', operator: '=', value: 'checkout' }], calculation: { operator: 'p99', field: 'durationMs' } },
      threshold: { operator: '>', value: 300 },
      frequencyMinutes: 2,
    });
  });
});

describe('DrizzleNotificationChannels', () => {
  it('tells which ids are channels of the project', async () => {
    const [channel] = await sql<{ id: string }[]>`
      INSERT INTO notification_channels (project_id, type, name, config) VALUES (${PROJECT}, 'slack', 'alerts', '{}') RETURNING id`;
    const channels = new DrizzleNotificationChannels(drizzle(sql));
    const missing = '00000000-0000-4000-8000-000000000000';

    expect(await channels.existingIds(PROJECT, [channel?.id ?? '', missing])).toEqual([channel?.id]);
    expect(await channels.existingIds(OTHER_PROJECT, [channel?.id ?? ''])).toEqual([]);
    expect((await channels.enabledChannels(PROJECT, [channel?.id ?? ''])).map((found) => found.name)).toEqual(['alerts']);
  });
});

describe('ClickHouseAlertQueryRunner', () => {
  const runner = () => new ClickHouseAlertQueryRunner(telemetry.telemetry);
  let spanNumber = 0;

  async function span(service: string, at: Date, attributes: Record<string, unknown>, status = 'OK', durationMs = 10) {
    spanNumber += 1;
    const id = spanNumber.toString(16).padStart(16, '0');
    await telemetry.telemetry.insert('spans', [
      spanRow({ projectId: PROJECT, traceId: id.padStart(32, '0'), spanId: id, serviceName: service, name: 'invoke', kind: 'SERVER', statusCode: status, startTime: at, durationMs, attributes }),
    ]);
  }

  const traces = (changes: Partial<AlertQueryDefinition>): AlertQueryDefinition => ({ ...definition().query, ...changes });

  beforeEach(async () => {
    await span('prod-slack-handler', minutesAgo(50), { billedDuration: 521 });
    await span('prod-slack-handler', minutesAgo(5), { billedDuration: 300 }, 'ERROR');
    await span('prod-vortex-command', minutesAgo(30), { billedDuration: '400' });
    await span('prod-vortex-command', minutesAgo(20), { billedDuration: 'n/a' });
    await span('prod-logs-alerts-handler', minutesAgo(90), { billedDuration: 9999 });
    await span('prod-logs-alerts-handler', minutesAgo(10), {});
  });

  it('calculates each group over the period, the largest first, leaving out the groups without a value', async () => {
    expect(await runner().totals(PROJECT, traces({}), lastHour)).toEqual([
      { group: 'prod-slack-handler', value: 521 },
      { group: 'prod-vortex-command', value: 400 },
    ]);
  });

  it('counts the events of the project only, with the filters of the query', async () => {
    const errors = traces({ filters: [{ field: 'statusCode', operator: '=', value: 'ERROR' }], calculation: { operator: 'count', field: null }, groupBy: [] });
    expect(await runner().totals(PROJECT, errors, lastHour)).toEqual([{ group: '', value: 1 }]);
    expect(await runner().totals(OTHER_PROJECT, errors, lastHour)).toEqual([]);
  });

  it('compares numbers as numbers in the filters', async () => {
    const big = traces({ filters: [{ field: '@billedDuration', operator: '>', value: '450' }], calculation: { operator: 'count', field: null } });
    expect(await runner().totals(PROJECT, big, lastHour)).toEqual([{ group: 'prod-slack-handler', value: 1 }]);
  });

  it('takes percentiles of an attribute', async () => {
    const p50 = traces({ calculation: { operator: 'p50', field: '@billedDuration' }, groupBy: [] });
    expect(await runner().totals(PROJECT, p50, lastHour)).toEqual([{ group: '', value: 400 }]);
  });

  it('draws the value of each group per minute, oldest first', async () => {
    const series = await runner().series(PROJECT, traces({}), lastHour);
    expect(series).toEqual([
      { time: minutesAgo(50), values: { 'prod-slack-handler': 521 } },
      { time: minutesAgo(30), values: { 'prod-vortex-command': 400 } },
      { time: minutesAgo(5), values: { 'prod-slack-handler': 300 } },
    ]);
  });

  it('reads the value of a metric and the severity number of a log as numbers', async () => {
    await telemetry.telemetry.insert('metrics', [
      metricRow({ projectId: PROJECT, serviceName: 'api', metricName: 'requests', metricType: 'sum', timestamp: minutesAgo(3), value: 7 }),
      metricRow({ projectId: PROJECT, serviceName: 'api', metricName: 'requests', metricType: 'sum', timestamp: minutesAgo(2), value: 2.5 }),
    ]);
    await telemetry.telemetry.insert('logs', [logRow({ projectId: PROJECT, serviceName: 'api', timestamp: minutesAgo(3), severityNumber: 17, body: 'boom' })]);

    const metricSum: AlertQueryDefinition = { dataset: 'metrics', filters: [{ field: 'metricName', operator: '=', value: 'requests' }], calculation: { operator: 'sum', field: 'value' }, groupBy: [] };
    const severeLogs: AlertQueryDefinition = { dataset: 'logs', filters: [{ field: 'severityNumber', operator: '>=', value: '17' }, { field: 'body', operator: 'contains', value: 'BOO' }], calculation: { operator: 'count', field: null }, groupBy: ['serviceName'] };

    expect(await runner().totals(PROJECT, metricSum, lastHour)).toEqual([{ group: '', value: 9.5 }]);
    expect(await runner().totals(PROJECT, severeLogs, lastHour)).toEqual([{ group: 'api', value: 1 }]);
  });
});
