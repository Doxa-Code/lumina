import { describe, expect, it } from 'vitest';
import type { StatusIncident } from '../../domain/status-incident.js';
import type { StatusPage } from '../../domain/status-page.js';
import { GetPublicStatus, OpenStatusIncident, PostStatusIncidentUpdate, SaveStatusPage } from './manage-status-page.js';
import type { StatusIncidentRepository, StatusPageRepository } from './status-page-ports.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => NOW };
const ids = () => {
  let next = 0;
  return { next: () => `id${++next}` };
};

class MemoryPages implements StatusPageRepository {
  readonly saved: StatusPage[] = [];
  async findByProject(projectId: string) {
    return this.saved.find((page) => page.snapshot().projectId === projectId) ?? null;
  }
  async findBySlug(slug: string) {
    return this.saved.find((page) => page.snapshot().slug === slug) ?? null;
  }
  async save(page: StatusPage) {
    if (!this.saved.includes(page)) this.saved.push(page);
  }
}

class MemoryIncidents implements StatusIncidentRepository {
  readonly saved = new Map<string, StatusIncident>();
  async findById(projectId: string, id: string) {
    const incident = this.saved.get(id);
    return incident && incident.snapshot().projectId === projectId ? incident : null;
  }
  async listRecent(projectId: string) {
    return [...this.saved.values()].filter((incident) => incident.snapshot().projectId === projectId);
  }
  async save(incident: StatusIncident) {
    this.saved.set(incident.id, incident);
  }
}

const SETTINGS = { slug: 'shop', title: 'Shop status', description: null, published: true };

describe('SaveStatusPage', () => {
  it('creates the page of the project, changes it after and refuses a slug of another project', async () => {
    const pages = new MemoryPages();
    const save = new SaveStatusPage(pages, ids(), clock);

    await save.execute({ projectId: 'p1', ...SETTINGS });
    const changed = await save.execute({ projectId: 'p1', ...SETTINGS, title: 'Shop' });
    const taken = await save.execute({ projectId: 'p2', ...SETTINGS });

    expect(changed.ok && changed.value).toMatchObject({ id: 'id1', title: 'Shop' });
    expect(pages.saved).toHaveLength(1);
    expect(!taken.ok && taken.error.code).toBe('STATUS_PAGE_SLUG_TAKEN');
  });
});

describe('GetPublicStatus', () => {
  it('shows a published page with its components and the open incidents first', async () => {
    const pages = new MemoryPages();
    const incidents = new MemoryIncidents();
    await new SaveStatusPage(pages, ids(), clock).execute({ projectId: 'p1', ...SETTINGS });
    const open = new OpenStatusIncident(incidents, ids(), clock);
    const first = await open.execute({ projectId: 'p1', title: 'Old', impact: 'outage', message: 'Down' });
    await open.execute({ projectId: 'p1', title: 'Slow', impact: 'degraded', message: 'Slow' });
    await new PostStatusIncidentUpdate(incidents, { next: () => 'u9' }, clock).execute({
      projectId: 'p1',
      incidentId: first.ok ? first.value.id : '',
      status: 'resolved',
      message: 'Back',
    });
    const components = { componentsOf: async () => [{ name: 'API', state: 'up' as const, uptime: 1, dailyUptime: [] }] };

    const status = await new GetPublicStatus(pages, incidents, components, clock).execute({ slug: 'SHOP' });

    expect(status.ok && status.value).toMatchObject({ title: 'Shop status', overall: 'degraded', components: [{ name: 'API' }] });
    expect(status.ok && status.value.incidents.map((incident) => incident.title)).toEqual(['Slow', 'Old']);
    expect(status.ok && 'projectId' in status.value.incidents[0]!).toBe(false);
  });

  it('answers not found for an unpublished page', async () => {
    const pages = new MemoryPages();
    await new SaveStatusPage(pages, ids(), clock).execute({ projectId: 'p1', ...SETTINGS, published: false });
    const status = await new GetPublicStatus(pages, new MemoryIncidents(), { componentsOf: async () => [] }, clock).execute({ slug: 'shop' });
    expect(!status.ok && status.error.code).toBe('STATUS_PAGE_NOT_FOUND');
  });
});
