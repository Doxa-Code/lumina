import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { ListUptimeChecks, ListUptimeMonitors } from '../../../application/usecases/list-uptime-monitors.js';
import type { DeleteUptimeMonitor, SaveUptimeMonitor } from '../../../application/usecases/save-uptime-monitor.js';

export interface UptimeUseCases {
  saveUptimeMonitor: SaveUptimeMonitor;
  deleteUptimeMonitor: DeleteUptimeMonitor;
  listUptimeMonitors: ListUptimeMonitors;
  listUptimeChecks: ListUptimeChecks;
}

const settingsSchema = z.object({
  name: z.string(),
  url: z.string(),
  expectedStatusMin: z.number().int(),
  expectedStatusMax: z.number().int(),
  intervalSeconds: z.number().int(),
  timeoutMs: z.number().int(),
  shownOnStatusPage: z.boolean(),
  notificationChannelIds: z.array(z.string().uuid()),
});

export function createUptimeRouter(useCases: UptimeUseCases) {
  return router({
    list: projectProcedure.query(({ ctx }) => unwrap(async () => right(await useCases.listUptimeMonitors.execute({ projectId: ctx.project.id })))),

    checks: projectProcedure
      .input(z.object({ monitorId: z.string().uuid() }))
      .query(({ ctx, input }) => unwrap(async () => right(await useCases.listUptimeChecks.execute({ projectId: ctx.project.id, monitorId: input.monitorId })))),

    save: projectProcedure
      .input(z.object({ id: z.string().uuid().optional(), settings: settingsSchema }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.saveUptimeMonitor.execute({ projectId: ctx.project.id, ...input }))),

    delete: projectProcedure
      .input(z.object({ id: z.string().uuid() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.deleteUptimeMonitor.execute({ projectId: ctx.project.id, id: input.id }))),
  });
}
