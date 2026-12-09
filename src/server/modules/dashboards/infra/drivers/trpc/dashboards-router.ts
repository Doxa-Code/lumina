import {
  addWidgetSchema,
  arrangeWidgetsSchema,
  changeDashboardVisibilitySchema,
  changeWidgetSchema,
  createDashboardSchema,
  dashboardIdInputSchema,
  describeDashboardSchema,
  duplicateDashboardSchema,
  readWidgetDataSchema,
  widgetRefSchema,
} from '../../../../../../shared/dashboard-definition.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { Viewer } from '../../../application/dto/dashboard-dto.js';
import type { EditWidgets } from '../../../application/usecases/edit-widgets.js';
import type { ManageDashboards } from '../../../application/usecases/manage-dashboards.js';
import type { ReadWidgetData } from '../../../application/usecases/read-widget-data.js';

export interface DashboardsUseCases {
  manageDashboards: ManageDashboards;
  editWidgets: EditWidgets;
  readWidgetData: ReadWidgetData;
}

const viewerOf = (ctx: { user: { id: string }; project: { id: string } }): Viewer => ({ projectId: ctx.project.id, userId: ctx.user.id });

export function createDashboardsRouter(useCases: DashboardsUseCases) {
  const { manageDashboards, editWidgets, readWidgetData } = useCases;

  return router({
    list: projectProcedure.query(({ ctx }) => manageDashboards.list(viewerOf(ctx))),

    get: projectProcedure.input(dashboardIdInputSchema).query(({ ctx, input }) => unwrap(() => manageDashboards.get(viewerOf(ctx), input.id))),

    create: projectProcedure.input(createDashboardSchema).mutation(({ ctx, input }) => unwrap(() => manageDashboards.create(viewerOf(ctx), input))),

    describe: projectProcedure
      .input(describeDashboardSchema)
      .mutation(({ ctx, input }) => unwrap(() => manageDashboards.describe(viewerOf(ctx), input))),

    changeVisibility: projectProcedure
      .input(changeDashboardVisibilitySchema)
      .mutation(({ ctx, input }) => unwrap(() => manageDashboards.changeVisibility(viewerOf(ctx), input))),

    duplicate: projectProcedure
      .input(duplicateDashboardSchema)
      .mutation(({ ctx, input }) => unwrap(() => manageDashboards.duplicate(viewerOf(ctx), input))),

    remove: projectProcedure.input(dashboardIdInputSchema).mutation(({ ctx, input }) => unwrap(() => manageDashboards.remove(viewerOf(ctx), input.id))),

    addWidget: projectProcedure.input(addWidgetSchema).mutation(({ ctx, input }) => unwrap(() => editWidgets.add(viewerOf(ctx), input))),

    changeWidget: projectProcedure.input(changeWidgetSchema).mutation(({ ctx, input }) => unwrap(() => editWidgets.change(viewerOf(ctx), input))),

    removeWidget: projectProcedure.input(widgetRefSchema).mutation(({ ctx, input }) => unwrap(() => editWidgets.remove(viewerOf(ctx), input))),

    arrangeWidgets: projectProcedure
      .input(arrangeWidgetsSchema)
      .mutation(({ ctx, input }) => unwrap(() => editWidgets.arrange(viewerOf(ctx), input))),

    widgetData: projectProcedure
      .input(readWidgetDataSchema)
      .query(({ ctx, input }) => unwrap(() => readWidgetData.execute(viewerOf(ctx), input))),
  });
}
