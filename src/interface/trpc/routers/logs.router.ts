import { z } from 'zod';
import { router, projectProcedure } from '../../../server/kernel/infra/drivers/trpc/trpc.js';
import { telemetry } from '../../../infrastructure/database/telemetry-connection.js';
import { attributeFiltersSchema } from '../../../shared/attribute-filter.js';
import { ClickHouseLogList } from '../../../server/modules/logs/infra/db/clickhouse-log-list.js';

const logList = new ClickHouseLogList(telemetry);

export const logsRouter = router({
  list: projectProcedure
    .input(
      z.object({
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
        serviceName: z.string().optional(),
        severityNumber: z.number().min(1).max(24).optional(),
        traceId: z.string().optional(),
        search: z.string().optional(),
        attributes: attributeFiltersSchema,
        limit: z.number().min(1).max(100).default(50),
        offset: z.number().min(0).default(0),
      })
    )
    .query(({ ctx, input }) =>
      logList.list(ctx.project!.id, {
        ...input,
        from: input.from ? new Date(input.from) : undefined,
        to: input.to ? new Date(input.to) : undefined,
      })
    ),

  get: projectProcedure
    .input(
      z.object({
        logId: z.string().uuid(),
      })
    )
    .query(({ ctx, input }) => logList.get(ctx.project!.id, input.logId)),
});
