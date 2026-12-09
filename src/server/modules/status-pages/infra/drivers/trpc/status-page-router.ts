import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, publicProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type {
  GetPublicStatus,
  GetStatusPage,
  ListStatusIncidents,
  OpenStatusIncident,
  PostStatusIncidentUpdate,
  SaveStatusPage,
} from '../../../application/usecases/manage-status-page.js';
import { INCIDENT_IMPACTS, INCIDENT_STATUSES } from '../../../domain/status-incident.js';

export interface StatusPageUseCases {
  getStatusPage: GetStatusPage;
  saveStatusPage: SaveStatusPage;
  listStatusIncidents: ListStatusIncidents;
  openStatusIncident: OpenStatusIncident;
  postStatusIncidentUpdate: PostStatusIncidentUpdate;
  getPublicStatus: GetPublicStatus;
}

export function createStatusPageRouter(useCases: StatusPageUseCases) {
  return router({
    settings: projectProcedure.query(({ ctx }) => unwrap(async () => right(await useCases.getStatusPage.execute({ projectId: ctx.project.id })))),

    save: projectProcedure
      .input(z.object({ slug: z.string(), title: z.string(), description: z.string().nullable(), published: z.boolean() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.saveStatusPage.execute({ projectId: ctx.project.id, ...input }))),

    incidents: projectProcedure.query(({ ctx }) => unwrap(async () => right(await useCases.listStatusIncidents.execute({ projectId: ctx.project.id })))),

    openIncident: projectProcedure
      .input(z.object({ title: z.string(), impact: z.enum(INCIDENT_IMPACTS), message: z.string() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.openStatusIncident.execute({ projectId: ctx.project.id, ...input }))),

    postUpdate: projectProcedure
      .input(z.object({ incidentId: z.string().uuid(), status: z.enum(INCIDENT_STATUSES), message: z.string() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.postStatusIncidentUpdate.execute({ projectId: ctx.project.id, ...input }))),

    /** The page anyone can read, without signing in. */
    public: publicProcedure.input(z.object({ slug: z.string().max(60) })).query(({ input }) => unwrap(() => useCases.getPublicStatus.execute(input))),
  });
}
