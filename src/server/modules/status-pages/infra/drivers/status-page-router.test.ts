import { describe, expect, it } from 'vitest';
import { callProcedure } from '../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../kernel/infra/drivers/trpc/trpc.js';
import {
  GetPublicStatus,
  GetStatusPage,
  ListStatusIncidents,
  OpenStatusIncident,
  PostStatusIncidentUpdate,
  SaveStatusPage,
} from '../../application/usecases/manage-status-page.js';
import type { StatusIncident } from '../../domain/status-incident.js';
import type { StatusPage } from '../../domain/status-page.js';
import { createStatusPageRouter } from './trpc/status-page-router.js';

const clock = { now: () => new Date('2026-12-08T12:00:00Z') };

function setup() {
  let next = 0;
  const ids = { next: () => `6f1d2c3b-0000-4000-8000-00000000${String(++next).padStart(4, '0')}` };
  const pages: StatusPage[] = [];
  const incidents = new Map<string, StatusIncident>();
  const pageRepository = {
    findByProject: async (projectId: string) => pages.find((page) => page.snapshot().projectId === projectId) ?? null,
    findBySlug: async (slug: string) => pages.find((page) => page.snapshot().slug === slug) ?? null,
    save: async (page: StatusPage) => void (pages.includes(page) || pages.push(page)),
  };
  const incidentRepository = {
    findById: async (_projectId: string, id: string) => incidents.get(id) ?? null,
    listRecent: async () => [...incidents.values()],
    save: async (incident: StatusIncident) => void incidents.set(incident.id, incident),
  };
  return router({
    statusPages: createStatusPageRouter({
      getStatusPage: new GetStatusPage(pageRepository),
      saveStatusPage: new SaveStatusPage(pageRepository, ids, clock),
      listStatusIncidents: new ListStatusIncidents(incidentRepository, clock),
      openStatusIncident: new OpenStatusIncident(incidentRepository, ids, clock),
      postStatusIncidentUpdate: new PostStatusIncidentUpdate(incidentRepository, ids, clock),
      getPublicStatus: new GetPublicStatus(pageRepository, incidentRepository, { componentsOf: async () => [] }, clock),
    }),
  });
}

describe('statusPages router', () => {
  it('lets a member publish the page and anyone read it without signing in', async () => {
    const appRouter = setup();
    await callProcedure(appRouter, 'statusPages.save', { slug: 'shop', title: 'Shop', description: null, published: true }, { mutation: true });
    await callProcedure(appRouter, 'statusPages.openIncident', { title: 'Slow checkout', impact: 'degraded', message: 'Looking into it' }, { mutation: true });

    const anonymous = await callProcedure(appRouter, 'statusPages.public', { slug: 'shop' }, { context: {} });

    expect(anonymous.status).toBe(200);
    expect(anonymous.data).toMatchObject({ title: 'Shop', overall: 'degraded', incidents: [{ title: 'Slow checkout' }] });
  });

  it('answers 404 for a page that does not exist and 422 for an update of a resolved incident', async () => {
    const appRouter = setup();
    expect((await callProcedure(appRouter, 'statusPages.public', { slug: 'nope' }, { context: {} })).status).toBe(404);
    const opened = await callProcedure(appRouter, 'statusPages.openIncident', { title: 'Down', impact: 'outage', message: 'Down' }, { mutation: true });
    const incidentId = (opened.data as { id: string }).id;
    await callProcedure(appRouter, 'statusPages.postUpdate', { incidentId, status: 'resolved', message: 'Fixed' }, { mutation: true });
    const again = await callProcedure(appRouter, 'statusPages.postUpdate', { incidentId, status: 'monitoring', message: 'Again' }, { mutation: true });
    expect(again).toMatchObject({ status: 422, appError: { code: 'STATUS_INCIDENT_RESOLVED' } });
  });
});
