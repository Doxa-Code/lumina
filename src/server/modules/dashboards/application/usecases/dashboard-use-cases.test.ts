import { beforeEach, describe, expect, it } from 'vitest';
import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import { InMemoryDashboardRepository } from '../../infra/db/in-memory-dashboard-repository.js';
import type { SeriesPoint } from '../dto/dashboard-dto.js';
import { EditWidgets } from './edit-widgets.js';
import { ManageDashboards } from './manage-dashboards.js';
import { ReadWidgetData } from './read-widget-data.js';
import type { Period, QuerySeries, WidgetTelemetry } from './widget-telemetry.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const PROJECT = 'project-1';
const OWNER = { projectId: PROJECT, userId: 'user-owner' };
const TEAMMATE = { projectId: PROJECT, userId: 'user-teammate' };
const OUTSIDER = { projectId: 'project-2', userId: 'user-owner' };
const POSITION = { x: 0, y: 0, w: 6, h: 3 };

const QUERY: AlertQueryDefinition = {
  dataset: 'traces',
  filters: [],
  calculation: { operator: 'count', field: null },
  groupBy: ['serviceName'],
};

class FakeQuerySeries implements QuerySeries {
  asked: Array<{ projectId: string; query: AlertQueryDefinition; period: Period }> = [];
  constructor(public points: SeriesPoint[] = []) {}

  async series(projectId: string, query: AlertQueryDefinition, period: Period) {
    this.asked.push({ projectId, query, period });
    return this.points;
  }
}

class FakeTelemetry implements WidgetTelemetry {
  traceCriteria: unknown[] = [];

  async metricPoints() {
    return [{ timestamp: NOW, value: 3 }];
  }

  async recentTraces(_projectId: string, criteria: { serviceName: string | null; limit: number }) {
    this.traceCriteria.push(criteria);
    return [];
  }

  async recentLogs() {
    return [];
  }

  async latestAlerts() {
    return [];
  }
}

let repository: InMemoryDashboardRepository;
let manage: ManageDashboards;
let edit: EditWidgets;
let querySeries: FakeQuerySeries;
let telemetry: FakeTelemetry;
let read: ReadWidgetData;

beforeEach(() => {
  repository = new InMemoryDashboardRepository();
  let sequence = 0;
  const ids = { next: () => `id-${++sequence}` };
  const clock = { now: () => NOW };
  manage = new ManageDashboards(repository, ids, clock);
  edit = new EditWidgets(repository, ids, clock);
  querySeries = new FakeQuerySeries();
  telemetry = new FakeTelemetry();
  read = new ReadWidgetData(repository, telemetry, querySeries, clock);
});

async function createDashboard(name = 'Checkout') {
  const created = await manage.create(OWNER, { name, description: '' });
  if (!created.ok) throw new Error(created.error.code);
  return created.value.id;
}

async function addQueryWidget(dashboardId: string) {
  const added = await edit.add(OWNER, { dashboardId, type: 'query', title: 'Requests', description: '', config: { query: QUERY }, position: POSITION });
  if (!added.ok) throw new Error(added.error.code);
  return added.value.id;
}

describe('ManageDashboards', () => {
  it('lists the dashboards open to the member: theirs and the team ones', async () => {
    const mine = await createDashboard('Mine');
    const shared = await manage.create(TEAMMATE, { name: 'Shared', description: '' });
    await manage.create(TEAMMATE, { name: 'Private of teammate', description: '' });
    if (shared.ok) await manage.changeVisibility(TEAMMATE, { id: shared.value.id, visibility: 'team' });

    const list = await manage.list(OWNER);

    expect(list.map((dashboard) => [dashboard.name, dashboard.isOwner])).toEqual(
      expect.arrayContaining([
        ['Mine', true],
        ['Shared', false],
      ]),
    );
    expect(list).toHaveLength(2);
    expect(list.find((dashboard) => dashboard.id === mine)?.visibility).toBe('private');
  });

  it('answers DASHBOARD_NOT_FOUND for a dashboard private to another member or of another project', async () => {
    const id = await createDashboard();

    for (const viewer of [TEAMMATE, OUTSIDER]) {
      const found = await manage.get(viewer, id);
      expect(found.ok).toBe(false);
      if (!found.ok) expect(found.error.code).toBe('DASHBOARD_NOT_FOUND');
    }
  });

  it('shows a team dashboard to every member, who may change it', async () => {
    const id = await createDashboard();
    await manage.changeVisibility(OWNER, { id, visibility: 'team' });

    const described = await manage.describe(TEAMMATE, { id, name: 'Checkout flow', description: 'p95 and errors' });
    const found = await manage.get(TEAMMATE, id);

    expect(described.ok).toBe(true);
    expect(found.ok && found.value).toMatchObject({ name: 'Checkout flow', description: 'p95 and errors', isOwner: false, visibility: 'team' });
  });

  it('refuses a member who is not the owner the change of who sees it', async () => {
    const id = await createDashboard();
    await manage.changeVisibility(OWNER, { id, visibility: 'team' });

    const changed = await manage.changeVisibility(TEAMMATE, { id, visibility: 'private' });

    expect(changed.ok).toBe(false);
    if (!changed.ok) expect(changed.error.code).toBe('DASHBOARD_OWNER_ONLY');
  });

  it('duplicates a dashboard into a private one of the member', async () => {
    const id = await createDashboard();
    await addQueryWidget(id);
    await manage.changeVisibility(OWNER, { id, visibility: 'team' });

    const copy = await manage.duplicate(TEAMMATE, { id, name: 'My checkout' });

    expect(copy.ok).toBe(true);
    if (!copy.ok) return;
    const found = await manage.get(TEAMMATE, copy.value.id);
    expect(found.ok && found.value).toMatchObject({ name: 'My checkout', visibility: 'private', isOwner: true });
    expect(found.ok && found.value.widgets.map((widget) => widget.config)).toEqual([{ query: QUERY }]);
  });

  it('deletes a dashboard open to the member, and no other', async () => {
    const id = await createDashboard();

    const byTeammate = await manage.remove(TEAMMATE, id);
    expect(byTeammate.ok).toBe(false);

    const byOwner = await manage.remove(OWNER, id);
    expect(byOwner.ok).toBe(true);
    expect(await repository.findById(PROJECT, id)).toBeNull();
  });
});

describe('EditWidgets', () => {
  it('adds, changes, moves and removes widgets of a dashboard', async () => {
    const dashboardId = await createDashboard();
    const widgetId = await addQueryWidget(dashboardId);

    await edit.change(OWNER, { dashboardId, widgetId, title: 'Requests per service', config: { query: QUERY, chart: 'bar' } });
    await edit.arrange(OWNER, { dashboardId, widgets: [{ id: widgetId, position: { x: 6, y: 0, w: 6, h: 4 } }] });

    const found = await manage.get(OWNER, dashboardId);
    expect(found.ok && found.value.widgets).toEqual([
      expect.objectContaining({ title: 'Requests per service', config: { query: QUERY, chart: 'bar' }, position: { x: 6, y: 0, w: 6, h: 4 } }),
    ]);

    await edit.remove(OWNER, { dashboardId, widgetId });
    const emptied = await manage.get(OWNER, dashboardId);
    expect(emptied.ok && emptied.value.widgets).toEqual([]);
  });

  it('answers WIDGET_QUERY_REQUIRED for a query widget without a query', async () => {
    const dashboardId = await createDashboard();

    const added = await edit.add(OWNER, { dashboardId, type: 'query', title: '', description: '', config: {}, position: POSITION });

    expect(added.ok).toBe(false);
    if (!added.ok) expect(added.error.code).toBe('WIDGET_QUERY_REQUIRED');
  });

  it('does not let a member edit the widgets of a dashboard private to another', async () => {
    const dashboardId = await createDashboard();

    const added = await edit.add(TEAMMATE, { dashboardId, type: 'markdown', title: '', description: '', config: {}, position: POSITION });

    expect(added.ok).toBe(false);
    if (!added.ok) expect(added.error.code).toBe('DASHBOARD_NOT_FOUND');
  });
});

describe('ReadWidgetData', () => {
  it('runs the query of a query widget over the period of the dashboard, ending now', async () => {
    const dashboardId = await createDashboard();
    const widgetId = await addQueryWidget(dashboardId);
    querySeries.points = [
      { time: new Date('2026-12-08T11:00:00Z'), values: { checkout: 4 } },
      { time: new Date('2026-12-08T11:30:00Z'), values: { checkout: 2, billing: 7 } },
    ];

    const data = await read.execute(OWNER, { dashboardId, widgetId, range: '1h' });

    expect(querySeries.asked).toEqual([{ projectId: PROJECT, query: QUERY, period: { from: new Date('2026-12-08T11:00:00Z'), to: NOW } }]);
    expect(data.ok && data.value).toEqual({
      type: 'query',
      from: new Date('2026-12-08T11:00:00Z'),
      to: NOW,
      groups: ['checkout', 'billing'],
      points: querySeries.points,
    });
  });

  it('reads the recent traces a trace widget asks for, within the limits', async () => {
    const dashboardId = await createDashboard();
    const added = await edit.add(OWNER, {
      dashboardId,
      type: 'trace_list',
      title: '',
      description: '',
      config: { serviceName: 'checkout', limit: 5000 },
      position: POSITION,
    });
    if (!added.ok) return;

    await read.execute(OWNER, { dashboardId, widgetId: added.value.id, range: '24h' });

    expect(telemetry.traceCriteria).toEqual([{ serviceName: 'checkout', limit: 100 }]);
  });

  it('answers WIDGET_NOT_FOUND for a widget the dashboard does not have', async () => {
    const dashboardId = await createDashboard();

    const data = await read.execute(OWNER, { dashboardId, widgetId: 'missing', range: '1h' });

    expect(data.ok).toBe(false);
    if (!data.ok) expect(data.error.code).toBe('WIDGET_NOT_FOUND');
  });
});
