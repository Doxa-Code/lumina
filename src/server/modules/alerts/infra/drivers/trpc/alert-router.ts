import { checkAlertSchema, getAlertSchema, saveAlertSchema } from '../../../../../../shared/alert-definition.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { CheckAlert } from '../../../application/usecases/check-alert.js';
import type { GetAlert } from '../../../application/usecases/get-alert.js';
import type { SaveAlert } from '../../../application/usecases/save-alert.js';

export interface AlertUseCases {
  getAlert: GetAlert;
  checkAlert: CheckAlert;
  saveAlert: SaveAlert;
}

/** The alert page: show an alert, check a definition before saving it, and save it. */
export function createAlertRouter(useCases: AlertUseCases) {
  return router({
    get: projectProcedure
      .input(getAlertSchema)
      .query(({ ctx, input }) => unwrap(() => useCases.getAlert.execute({ projectId: ctx.project.id, id: input.id }))),

    /** A read: it runs the definition and saves nothing, so the page can cache and refetch it. */
    check: projectProcedure
      .input(checkAlertSchema)
      .query(({ ctx, input }) => unwrap(() => useCases.checkAlert.execute({ projectId: ctx.project.id, definition: input.definition }))),

    save: projectProcedure
      .input(saveAlertSchema)
      .mutation(({ ctx, input }) =>
        unwrap(() => useCases.saveAlert.execute({ projectId: ctx.project.id, userId: ctx.user.id, id: input.id, definition: input.definition })),
      ),
  });
}
