import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import { describe, expect, it } from 'vitest';
import type { AlertDefinitionInput } from '../../../../../../shared/alert-definition.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { CheckAlert } from '../../../application/usecases/check-alert.js';
import { GetAlert } from '../../../application/usecases/get-alert.js';
import { SaveAlert } from '../../../application/usecases/save-alert.js';
import { InMemoryAlertRepository } from '../../db/in-memory-alert-repository.js';
import { createAlertRouter } from './alert-router.js';

const NOW = new Date('2026-12-08T13:46:00.000Z');
const PROJECT = { id: 'project-1', organizationId: 'organization-1', name: 'Shop', slug: 'shop', environment: 'production' };
const ALERT_ID = '3f2b8c1e-1d2a-4b5c-9e8f-0a1b2c3d4e5f';

const definition: AlertDefinitionInput = {
  name: 'errors-in-lambda-logs-alert',
  query: { dataset: 'logs', calculation: { operator: 'max', field: '@billedDuration' }, groupBy: ['serviceName'] },
  threshold: { operator: '>', value: 0 },
  windowMinutes: 60,
  frequencyMinutes: 10,
};

type Body = { result?: { data: { json: unknown } }; error?: { json: { data: { appError: { code: string } | null } } } };

function setup() {
  const alerts = new InMemoryAlertRepository();
  const clock = { now: () => NOW };
  const runner = { totals: async () => [{ group: 'prod-slack-handler', value: 521 }], series: async () => [] };
  const appRouter = router({
    alerts: createAlertRouter({
      getAlert: new GetAlert(alerts),
      checkAlert: new CheckAlert(runner, clock),
      saveAlert: new SaveAlert(alerts, { existingIds: async () => [] }, { next: () => ALERT_ID }, clock),
    }),
  });

  const call = async (procedure: string, input: unknown, method: 'GET' | 'POST') => {
    const url = new URL(`http://tracklime.test/api/trpc/alerts.${procedure}`);
    if (method === 'GET') url.searchParams.set('input', JSON.stringify(superjson.serialize(input)));
    const response = await fetchRequestHandler({
      endpoint: '/api/trpc',
      req: new Request(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'POST' ? JSON.stringify(superjson.serialize(input)) : undefined,
      }),
      router: appRouter,
      createContext: () => ({ req: {} as never, res: {} as never, user: { id: 'user-1', toJSON: () => ({}) }, project: PROJECT }),
    });
    return { status: response.status, body: (await response.json()) as Body };
  };
  return { call };
}

describe('alert router', () => {
  it('saves an alert of the project and shows it', async () => {
    const { call } = setup();

    const saved = await call('save', { definition }, 'POST');
    expect(saved.body.result?.data.json).toEqual({ id: ALERT_ID });

    const shown = await call('get', { id: ALERT_ID }, 'GET');
    expect(shown.status).toBe(200);
    expect(shown.body.result?.data.json).toMatchObject({
      id: ALERT_ID,
      state: 'ok',
      definition: { name: 'errors-in-lambda-logs-alert', description: '', channelIds: [], severity: 'warning', query: { filters: [] } },
      latestChecks: [],
    });
  });

  it('checks a definition without saving it', async () => {
    const { call } = setup();
    const checked = await call('check', { definition }, 'POST');
    expect(checked.body.result?.data.json).toMatchObject({ triggered: true, groups: [{ group: 'prod-slack-handler', value: 521, breached: true }] });
  });

  it('answers an invalid definition with 400 and its code, and a missing alert with 404', async () => {
    const { call } = setup();

    const invalid = await call('check', { definition: { ...definition, windowMinutes: 0 } }, 'POST');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error?.json.data.appError?.code).toBe('ALERT_WINDOW_OUT_OF_RANGE');

    const missing = await call('get', { id: ALERT_ID }, 'GET');
    expect(missing.status).toBe(404);
    expect(missing.body.error?.json.data.appError?.code).toBe('ALERT_NOT_FOUND');
  });
});
