import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { DeleteRunbook, ListRunbooks, PinRunbook, RunbooksForErrorGroup, SaveRunbook } from '../../../application/usecases/manage-runbooks.js';

export interface RunbookUseCases {
  saveRunbook: SaveRunbook;
  deleteRunbook: DeleteRunbook;
  listRunbooks: ListRunbooks;
  runbooksForErrorGroup: RunbooksForErrorGroup;
  pinRunbook: PinRunbook;
}

const contentSchema = z.object({
  title: z.string(),
  body: z.string(),
  errorTextPattern: z.string().nullable(),
  serviceName: z.string().nullable(),
});

export function createRunbookRouter(useCases: RunbookUseCases) {
  return router({
    list: projectProcedure.query(({ ctx }) => unwrap(async () => right(await useCases.listRunbooks.execute({ projectId: ctx.project.id })))),

    save: projectProcedure
      .input(z.object({ id: z.string().uuid().optional(), content: contentSchema }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.saveRunbook.execute({ projectId: ctx.project.id, ...input }))),

    delete: projectProcedure
      .input(z.object({ id: z.string().uuid() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.deleteRunbook.execute({ projectId: ctx.project.id, id: input.id }))),

    forErrorGroup: projectProcedure
      .input(z.object({ errorGroupId: z.string().uuid() }))
      .query(({ ctx, input }) => unwrap(() => useCases.runbooksForErrorGroup.execute({ projectId: ctx.project.id, errorGroupId: input.errorGroupId }))),

    pin: projectProcedure
      .input(z.object({ runbookId: z.string().uuid(), errorGroupId: z.string().uuid(), pinned: z.boolean() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.pinRunbook.execute({ projectId: ctx.project.id, ...input }))),
  });
}
