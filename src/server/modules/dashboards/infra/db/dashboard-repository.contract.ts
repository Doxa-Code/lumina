import { beforeEach, describe, expect, it } from 'vitest';
import type { DashboardRepository } from '../../application/usecases/dashboard-repository.js';
import { Dashboard, type DashboardSnapshot } from '../../domain/dashboard.js';

export const PROJECT = '6a1f0c3e-2b4d-4e5f-8a9b-0c1d2e3f4a5b';
export const OTHER_PROJECT = '7b2a1d4f-3c5e-4f6a-9b0c-1d2e3f4a5b6c';
export const OWNER = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

const ids = {
  checkout: '0d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01',
  billing: '0d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02',
  elsewhere: '0d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f03',
  latency: '0e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a01',
  notes: '0e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a02',
};

const CREATED_AT = new Date('2026-12-01T10:00:00.000Z');

const checkout = (changes: Partial<DashboardSnapshot> = {}): Dashboard =>
  Dashboard.restore({
    id: ids.checkout,
    projectId: PROJECT,
    ownerId: OWNER,
    name: 'Checkout',
    description: 'p95 and errors',
    visibility: 'team',
    widgets: [
      {
        id: ids.latency,
        type: 'query',
        title: 'Latency',
        description: '',
        config: {
          query: { dataset: 'traces', filters: [], calculation: { operator: 'p95', field: 'durationMs' }, groupBy: ['serviceName'] },
          chart: 'line',
        },
        position: { x: 0, y: 0, w: 6, h: 3 },
      },
      { id: ids.notes, type: 'markdown', title: '', description: '', config: { content: '# Runbook' }, position: { x: 6, y: 0, w: 6, h: 3 } },
    ],
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...changes,
  });

const byId = (snapshot: DashboardSnapshot | undefined) =>
  snapshot && { ...snapshot, widgets: [...snapshot.widgets].sort((a, b) => a.id.localeCompare(b.id)) };

/**
 * What every DashboardRepository must do. It runs against the in-memory fake (unit) and against Postgres
 * (integration); `createRepository` returns a repository with no dashboards.
 */
export function describeDashboardRepositoryContract(name: string, createRepository: () => Promise<DashboardRepository>) {
  describe(name, () => {
    let repository: DashboardRepository;

    beforeEach(async () => {
      repository = await createRepository();
    });

    it('gives back a dashboard as it was saved, with its widgets', async () => {
      await repository.save(checkout());

      const found = await repository.findById(PROJECT, ids.checkout);

      expect(byId(found?.toSnapshot())).toEqual(byId(checkout().toSnapshot()));
    });

    it('finds no dashboard of another project', async () => {
      await repository.save(checkout());

      expect(await repository.findById(OTHER_PROJECT, ids.checkout)).toBeNull();
      expect(await repository.allOf(OTHER_PROJECT)).toEqual([]);
    });

    it('stores the changes of a dashboard, and drops the widgets it no longer has', async () => {
      await repository.save(checkout());
      const dashboard = checkout();
      const later = new Date('2026-12-02T10:00:00.000Z');
      dashboard.describe({ name: 'Checkout flow', description: '' }, later);
      dashboard.changeVisibility('private', OWNER, later);
      dashboard.removeWidget(ids.notes, later);
      dashboard.arrange([{ id: ids.latency, position: { x: 0, y: 2, w: 12, h: 4 } }], later);

      await repository.save(dashboard);

      expect(byId((await repository.findById(PROJECT, ids.checkout))?.toSnapshot())).toEqual(byId(dashboard.toSnapshot()));
    });

    it('lists the dashboards of the project, the latest changed first', async () => {
      await repository.save(checkout());
      await repository.save(checkout({ id: ids.billing, name: 'Billing', widgets: [], updatedAt: new Date('2026-12-05T10:00:00.000Z') }));
      await repository.save(checkout({ id: ids.elsewhere, projectId: OTHER_PROJECT, widgets: [] }));

      const all = await repository.allOf(PROJECT);

      expect(all.map((dashboard) => dashboard.toSnapshot().name)).toEqual(['Billing', 'Checkout']);
    });

    it('removes a dashboard and its widgets', async () => {
      await repository.save(checkout());

      await repository.remove(PROJECT, ids.checkout);

      expect(await repository.findById(PROJECT, ids.checkout)).toBeNull();
    });

    it('does not remove a dashboard of another project', async () => {
      await repository.save(checkout());

      await repository.remove(OTHER_PROJECT, ids.checkout);

      expect(await repository.findById(PROJECT, ids.checkout)).not.toBeNull();
    });
  });
}
