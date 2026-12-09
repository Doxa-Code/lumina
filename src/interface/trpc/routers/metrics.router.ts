import { z } from 'zod';
import { startOfRange } from '../../../shared/time-range.js';
import { router, projectProcedure } from '../../../server/kernel/infra/drivers/trpc/trpc.js';
import { telemetry } from '../../../infrastructure/database/telemetry-connection.js';
import { ClickHouseMetricExplorer } from '../../../server/modules/metrics/infra/db/clickhouse-metric-explorer.js';

const explorer = new ClickHouseMetricExplorer(telemetry);

export const metricsRouter = router({
  list: projectProcedure
    .input(
      z.object({
        search: z.string().optional(),
        type: z.string().optional(),
        limit: z.number().min(1).max(100).default(50),
        timeRange: z.string().default('24h'),
      })
    )
    .query(({ input, ctx }) => explorer.list(ctx.project!.id, startOfRange(input.timeRange), { type: input.type, limit: input.limit })),

  get: projectProcedure
    .input(
      z.object({
        name: z.string(),
        timeRange: z.string().default('24h'),
      })
    )
    .query(({ input, ctx }) => explorer.points(ctx.project!.id, input.name, startOfRange(input.timeRange))),

  stats: projectProcedure.query(({ ctx }) => explorer.stats(ctx.project!.id, startOfRange('24h'))),

  types: projectProcedure.query(({ ctx }) => explorer.types(ctx.project!.id, startOfRange('24h'))),
});
