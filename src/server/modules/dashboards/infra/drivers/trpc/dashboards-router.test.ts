import { describe, expect, it } from 'vitest';
import { callProcedure, TEST_MEMBER_CONTEXT } from '../../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { EditWidgets } from '../../../application/usecases/edit-widgets.js';
import { ManageDashboards } from '../../../application/usecases/manage-dashboards.js';
import { ReadWidgetData } from '../../../application/usecases/read-widget-data.js';
import type { WidgetTelemetry } from '../../../application/usecases/widget-telemetry.js';
import { InMemoryDashboardRepository } from '../../db/in-memory-dashboard-repository.js';
import { createDashboardsRouter } from './dashboards-router.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const TEAMMATE_CONTEXT = { ...TEST_MEMBER_CONTEXT, user: { id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a02', toJSON: () => ({}) } };
const POSITION = { x: 0, y: 0, w: 6, h: 3 };
const QUERY = { dataset: 'logs', filters: [], calculation: { operator: 'count', field: null }, groupBy: [] };

const noTelemetry: WidgetTelemetry = {
  metricPoints: async () => [],
  recentTraces: async () => [],
  recentLogs: async () => [],
  latestAlerts: async () => [],
};

function setup() {
  const repository = new InMemoryDashboardRepository();
  let sequence = 0;
  const ids = { next: () => `0d1e2f3a-4b5c-4d6e-8f7a-${String(++sequence).padStart(12, '0')}` };
  const clock = { now: () => NOW };
  const points = [{ time: new Date('2026-12-08T11:30:00Z'), values: { '': 12 } }];
  return router({
    dashboards: createDashboardsRouter({
      manageDashboards: new ManageDashboards(repository, ids, clock),
      editWidgets: new EditWidgets(repository, ids, clock),
      readWidgetData: new ReadWidgetData(repository, noTelemetry, { series: async () => points }, clock),
    }),
  });
}

async function createDashboard(app: ReturnType<typeof setup>) {
  const created = await callProcedure(app, 'dashboards.create', { name: 'Checkout' }, { mutation: true });
  return (created.data as { id: string }).id;
}

describe('dashboards router', () => {
  it('creates a dashboard and charts a query widget over the period asked', async () => {
    const app = setup();
    const dashboardId = await createDashboard(app);
    const added = await callProcedure(
      app,
      'dashboards.addWidget',
      { dashboardId, type: 'query', title: 'Logs', config: { query: QUERY, chart: 'bar' }, position: POSITION },
      { mutation: true },
    );
    const widgetId = (added.data as { id: string }).id;

    const data = await callProcedure(app, 'dashboards.widgetData', { dashboardId, widgetId, range: '1h' });

    expect(data.status).toBe(200);
    expect(data.data).toMatchObject({ type: 'query', from: new Date('2026-12-08T11:00:00Z'), to: NOW, groups: [''] });
  });

  it('answers 400 WIDGET_QUERY_REQUIRED for a query widget without a query', async () => {
    const app = setup();
    const dashboardId = await createDashboard(app);

    const added = await callProcedure(app, 'dashboards.addWidget', { dashboardId, type: 'query', config: {}, position: POSITION }, { mutation: true });

    expect(added.status).toBe(400);
    expect(added.appError?.code).toBe('WIDGET_QUERY_REQUIRED');
  });

  it('answers 404 for a dashboard private to another member', async () => {
    const app = setup();
    const id = await createDashboard(app);

    const found = await callProcedure(app, 'dashboards.get', { id }, { context: TEAMMATE_CONTEXT });

    expect(found.status).toBe(404);
    expect(found.appError?.code).toBe('DASHBOARD_NOT_FOUND');
  });

  it('answers 403 when a member who is not the owner changes who sees a team dashboard', async () => {
    const app = setup();
    const id = await createDashboard(app);
    await callProcedure(app, 'dashboards.changeVisibility', { id, visibility: 'team' }, { mutation: true });

    const changed = await callProcedure(app, 'dashboards.changeVisibility', { id, visibility: 'private' }, { mutation: true, context: TEAMMATE_CONTEXT });

    expect(changed.status).toBe(403);
    expect(changed.appError?.code).toBe('DASHBOARD_OWNER_ONLY');
  });
});
