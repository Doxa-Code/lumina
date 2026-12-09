import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type {
  GetHelpdeskIntegration,
  LinkHelpdeskTicket,
  ListHelpdeskTickets,
  SaveHelpdeskIntegration,
  SendErrorGroupToHelpdesk,
} from '../../../application/usecases/manage-helpdesk.js';

export interface HelpdeskUseCases {
  getHelpdeskIntegration: GetHelpdeskIntegration;
  saveHelpdeskIntegration: SaveHelpdeskIntegration;
  listHelpdeskTickets: ListHelpdeskTickets;
  linkHelpdeskTicket: LinkHelpdeskTicket;
  sendErrorGroupToHelpdesk: SendErrorGroupToHelpdesk;
}

const errorGroup = z.object({ errorGroupId: z.string().uuid() });

/** The project's help desk webhook, and the tickets about each error group. */
export function createHelpdeskRouter(useCases: HelpdeskUseCases) {
  return router({
    integration: projectProcedure.query(({ ctx }) =>
      unwrap(async () => right(await useCases.getHelpdeskIntegration.execute({ projectId: ctx.project.id }))),
    ),

    saveIntegration: projectProcedure
      .input(z.object({ webhookUrl: z.string(), enabled: z.boolean(), rotateSecret: z.boolean().default(false) }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.saveHelpdeskIntegration.execute({ projectId: ctx.project.id, ...input }))),

    tickets: projectProcedure
      .input(errorGroup)
      .query(({ ctx, input }) => unwrap(async () => right(await useCases.listHelpdeskTickets.execute({ projectId: ctx.project.id, ...input })))),

    link: projectProcedure
      .input(errorGroup.extend({ ticketUrl: z.string() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.linkHelpdeskTicket.execute({ projectId: ctx.project.id, ...input }))),

    send: projectProcedure
      .input(errorGroup.extend({ note: z.string().max(2000).nullable().default(null) }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.sendErrorGroupToHelpdesk.execute({ projectId: ctx.project.id, ...input }))),
  });
}
