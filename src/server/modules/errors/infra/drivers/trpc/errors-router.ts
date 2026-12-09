import {
  assignErrorGroupsSchema,
  changeErrorGroupsStatusSchema,
  listErrorGroupsSchema,
  mergeErrorGroupsSchema,
} from '../../../../../../shared/error-groups.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { AssignErrorGroups } from '../../../application/usecases/assign-error-groups.js';
import type { ChangeErrorGroupsStatus } from '../../../application/usecases/change-error-groups-status.js';
import type { GetErrorsOverview } from '../../../application/usecases/get-errors-overview.js';
import type { ListErrorGroups } from '../../../application/usecases/list-error-groups.js';
import type { MergeErrorGroups } from '../../../application/usecases/merge-error-groups.js';
import type { SyncErrorGroups } from '../../../application/usecases/sync-error-groups.js';

export interface ErrorsUseCases {
  syncErrorGroups: SyncErrorGroups;
  listErrorGroups: ListErrorGroups;
  getErrorsOverview: GetErrorsOverview;
  changeErrorGroupsStatus: ChangeErrorGroupsStatus;
  assignErrorGroups: AssignErrorGroups;
  mergeErrorGroups: MergeErrorGroups;
}

export function createErrorsRouter(useCases: ErrorsUseCases) {
  return router({
    overview: projectProcedure.query(({ ctx }) => unwrap(() => useCases.getErrorsOverview.execute(ctx.project))),

    list: projectProcedure
      .input(listErrorGroupsSchema)
      .query(({ ctx, input }) => unwrap(() => useCases.listErrorGroups.execute(ctx.project.id, input))),

    sync: projectProcedure.mutation(({ ctx }) => unwrap(() => useCases.syncErrorGroups.execute(ctx.project.id))),

    changeStatus: projectProcedure
      .input(changeErrorGroupsStatusSchema)
      .mutation(({ ctx, input }) => unwrap(() => useCases.changeErrorGroupsStatus.execute(ctx.project.id, input))),

    assign: projectProcedure
      .input(assignErrorGroupsSchema)
      .mutation(({ ctx, input }) => unwrap(() => useCases.assignErrorGroups.execute(ctx.project, input))),

    merge: projectProcedure
      .input(mergeErrorGroupsSchema)
      .mutation(({ ctx, input }) => unwrap(() => useCases.mergeErrorGroups.execute(ctx.project.id, input))),
  });
}
