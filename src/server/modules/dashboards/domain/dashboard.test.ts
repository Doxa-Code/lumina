import { describe, expect, it } from 'vitest';
import type { AlertQueryDefinition } from '../../../../shared/alert-definition.js';
import { Dashboard } from './dashboard.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const LATER = new Date('2026-12-08T13:00:00Z');
const OWNER = 'user-owner';
const TEAMMATE = 'user-teammate';

const QUERY: AlertQueryDefinition = {
  dataset: 'traces',
  filters: [{ field: 'serviceName', operator: '=', value: 'checkout' }],
  calculation: { operator: 'p95', field: 'durationMs' },
  groupBy: ['name'],
};

const POSITION = { x: 0, y: 0, w: 6, h: 3 };

function newDashboard(name = 'Checkout'): Dashboard {
  const created = Dashboard.create({ id: 'dash-1', projectId: 'project-1', ownerId: OWNER, name, description: '', now: NOW });
  if (!created.ok) throw new Error(created.error.code);
  return created.value;
}

function withQueryWidget(): Dashboard {
  const dashboard = newDashboard();
  dashboard.addWidget({ id: 'widget-1', type: 'query', title: 'Latency', description: '', config: { query: QUERY }, position: POSITION }, NOW);
  return dashboard;
}

describe('Dashboard', () => {
  it('starts private to its owner, with no widgets', () => {
    const snapshot = newDashboard().toSnapshot();

    expect(snapshot).toMatchObject({ name: 'Checkout', visibility: 'private', ownerId: OWNER, widgets: [], createdAt: NOW, updatedAt: NOW });
  });

  it('rejects a name that is blank', () => {
    const created = Dashboard.create({ id: 'dash-1', projectId: 'project-1', ownerId: OWNER, name: '   ', description: '', now: NOW });

    expect(created.ok).toBe(false);
    if (!created.ok) expect(created.error).toMatchObject({ code: 'DASHBOARD_NAME_INVALID', kind: 'VALIDATION' });
  });

  it('keeps a private dashboard to its owner and opens a team dashboard to every member', () => {
    const dashboard = newDashboard();
    expect(dashboard.isOpenTo(OWNER)).toBe(true);
    expect(dashboard.isOpenTo(TEAMMATE)).toBe(false);

    dashboard.changeVisibility('team', OWNER, LATER);

    expect(dashboard.isOpenTo(TEAMMATE)).toBe(true);
    expect(dashboard.toSnapshot().updatedAt).toEqual(LATER);
  });

  it('lets only the owner change who sees the dashboard', () => {
    const dashboard = newDashboard();
    dashboard.changeVisibility('team', OWNER, NOW);

    const changed = dashboard.changeVisibility('private', TEAMMATE, LATER);

    expect(changed.ok).toBe(false);
    if (!changed.ok) expect(changed.error).toMatchObject({ code: 'DASHBOARD_OWNER_ONLY', kind: 'FORBIDDEN' });
    expect(dashboard.toSnapshot().visibility).toBe('team');
  });

  it('gives a dashboard with no owner to the member who makes it private', () => {
    const dashboard = Dashboard.restore({ ...newDashboard().toSnapshot(), ownerId: null, visibility: 'team' });

    dashboard.changeVisibility('private', TEAMMATE, LATER);

    expect(dashboard.toSnapshot()).toMatchObject({ ownerId: TEAMMATE, visibility: 'private' });
    expect(dashboard.isOpenTo(OWNER)).toBe(false);
  });

  it('renames and describes the dashboard', () => {
    const dashboard = newDashboard();

    dashboard.describe({ name: ' Payments ', description: 'Card flow' }, LATER);

    expect(dashboard.toSnapshot()).toMatchObject({ name: 'Payments', description: 'Card flow', updatedAt: LATER });
  });

  it('adds a query widget that carries its query', () => {
    const dashboard = withQueryWidget();

    expect(dashboard.widget('widget-1')?.query()).toEqual(QUERY);
  });

  it('rejects a query widget without a query', () => {
    const dashboard = newDashboard();

    const added = dashboard.addWidget({ id: 'widget-1', type: 'query', title: 'Latency', description: '', config: {}, position: POSITION }, NOW);

    expect(added.ok).toBe(false);
    if (!added.ok) expect(added.error).toMatchObject({ code: 'WIDGET_QUERY_REQUIRED', kind: 'VALIDATION' });
    expect(dashboard.toSnapshot().widgets).toHaveLength(0);
  });

  it('has no query for a widget of another type', () => {
    const dashboard = newDashboard();
    dashboard.addWidget({ id: 'widget-1', type: 'markdown', title: '', description: '', config: { content: '# Notes', query: QUERY }, position: POSITION }, NOW);

    expect(dashboard.widget('widget-1')?.query()).toBeNull();
  });

  it('changes a widget, keeping what was not changed', () => {
    const dashboard = withQueryWidget();
    const query = { ...QUERY, calculation: { operator: 'count' as const, field: null } };

    dashboard.changeWidget('widget-1', { title: 'Requests', config: { query, chart: 'bar' } }, LATER);

    expect(dashboard.widget('widget-1')?.toSnapshot()).toMatchObject({ title: 'Requests', config: { query, chart: 'bar' }, position: POSITION });
    expect(dashboard.toSnapshot().updatedAt).toEqual(LATER);
  });

  it('refuses to take the query away from a query widget', () => {
    const dashboard = withQueryWidget();

    const changed = dashboard.changeWidget('widget-1', { config: { chart: 'area' } }, LATER);

    expect(changed.ok).toBe(false);
    expect(dashboard.widget('widget-1')?.query()).toEqual(QUERY);
  });

  it('answers WIDGET_NOT_FOUND for a widget the dashboard does not have', () => {
    const dashboard = withQueryWidget();

    const changed = dashboard.changeWidget('missing', { title: 'x' }, LATER);
    const removed = dashboard.removeWidget('missing', LATER);
    const arranged = dashboard.arrange([{ id: 'missing', position: POSITION }], LATER);

    for (const result of [changed, removed, arranged]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatchObject({ code: 'WIDGET_NOT_FOUND', kind: 'NOT_FOUND' });
    }
  });

  it('removes a widget', () => {
    const dashboard = withQueryWidget();

    dashboard.removeWidget('widget-1', LATER);

    expect(dashboard.toSnapshot().widgets).toHaveLength(0);
  });

  it('moves the widgets it is given and leaves the others where they are', () => {
    const dashboard = withQueryWidget();
    dashboard.addWidget({ id: 'widget-2', type: 'markdown', title: '', description: '', config: {}, position: { x: 6, y: 0, w: 6, h: 3 } }, NOW);

    dashboard.arrange([{ id: 'widget-1', position: { x: 0, y: 3, w: 12, h: 4 } }], LATER);

    const positions = dashboard.toSnapshot().widgets.map((widget) => widget.position);
    expect(positions).toEqual([{ x: 0, y: 3, w: 12, h: 4 }, { x: 6, y: 0, w: 6, h: 3 }]);
  });

  it('duplicates into a private dashboard of the member, with copies of the widgets', () => {
    const dashboard = withQueryWidget();
    dashboard.changeVisibility('team', OWNER, NOW);
    const ids = ['widget-copy'];

    const copy = dashboard.duplicate({ id: 'dash-2', ownerId: TEAMMATE, name: 'Checkout (copy)', nextWidgetId: () => ids.shift() ?? 'x', now: LATER });

    expect(copy.ok).toBe(true);
    if (!copy.ok) return;
    const snapshot = copy.value.toSnapshot();
    expect(snapshot).toMatchObject({ id: 'dash-2', ownerId: TEAMMATE, name: 'Checkout (copy)', visibility: 'private', createdAt: LATER });
    expect(snapshot.widgets).toEqual([{ ...dashboard.toSnapshot().widgets[0], id: 'widget-copy' }]);
  });
});
