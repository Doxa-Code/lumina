import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { GetErrorGroupBrief } from '../../../application/usecases/get-error-group-brief.js';
import type { GetTimeline } from '../../../application/usecases/get-timeline.js';
import type { ListEndUsers } from '../../../application/usecases/list-end-users.js';
import type { SearchEverything } from '../../../application/usecases/search-everything.js';

export interface SupportUseCases {
  getTimeline: GetTimeline;
  listEndUsers: ListEndUsers;
  searchEverything: SearchEverything;
  getErrorGroupBrief: GetErrorGroupBrief;
}

const timelineSchema = z.object({
  kind: z.enum(['end-user', 'browser-session']),
  identifier: z.string(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

/** What the support team reads about an end user or a browser session, and the global search. */
export function createSupportRouter(useCases: SupportUseCases) {
  return router({
    timeline: projectProcedure
      .input(timelineSchema)
      .query(({ ctx, input }) => unwrap(() => useCases.getTimeline.execute({ projectId: ctx.project.id, ...input }))),

    endUsers: projectProcedure.query(({ ctx }) =>
      unwrap(async () => right(await useCases.listEndUsers.execute({ projectId: ctx.project.id }))),
    ),

    search: projectProcedure
      .input(z.object({ term: z.string() }))
      .query(({ ctx, input }) => unwrap(() => useCases.searchEverything.execute({ projectId: ctx.project.id, term: input.term }))),

    errorGroup: projectProcedure
      .input(z.object({ errorGroupId: z.string().uuid() }))
      .query(({ ctx, input }) => unwrap(() => useCases.getErrorGroupBrief.execute({ projectId: ctx.project.id, errorGroupId: input.errorGroupId }))),
  });
}
