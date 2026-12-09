import { z } from 'zod';
import { router, projectProcedure } from '../../../server/kernel/infra/drivers/trpc/trpc.js';
import { telemetry } from '../../../infrastructure/database/telemetry-connection.js';
import { attributeFiltersSchema } from '../../../shared/attribute-filter.js';
import { summaryPeriod } from '../../../server/modules/tracing/domain/summary-period.js';
import { ClickHouseTraceExplorer } from '../../../server/modules/tracing/infra/db/clickhouse-trace-explorer.js';

const periodInput = {
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
};

/** The period of a summary: the one asked for, or by default the last 24 hours. */
const summaryPeriodOf = (input: { from?: string; to?: string }) =>
  summaryPeriod(new Date(), input.from ? new Date(input.from) : undefined, input.to ? new Date(input.to) : undefined);

const explorer = new ClickHouseTraceExplorer(telemetry);

export const tracesRouter = router({
  list: projectProcedure
    .input(
      z.object({
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
        serviceName: z.string().optional(),
        statusCode: z.enum(['UNSET', 'OK', 'ERROR']).optional(),
        search: z.string().optional(),
        attributes: attributeFiltersSchema,
        limit: z.number().min(1).max(100).default(50),
        offset: z.number().min(0).default(0),
      })
    )
    .query(({ ctx, input }) =>
      explorer.list(ctx.project!.id, {
        ...input,
        from: input.from ? new Date(input.from) : undefined,
        to: input.to ? new Date(input.to) : undefined,
      })
    ),

  get: projectProcedure
    .input(
      z.object({
        traceId: z.string(),
      })
    )
    .query(({ ctx, input }) => explorer.get(ctx.project!.id, input.traceId)),

  services: projectProcedure
    .input(z.object(periodInput))
    .query(({ ctx, input }) => explorer.services(ctx.project!.id, summaryPeriodOf(input))),

  // The slowest endpoints of the period (by default the last 24 hours)
  slowestEndpoints: projectProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(20).default(10),
        ...periodInput,
      })
    )
    .query(({ ctx, input }) => explorer.slowestEndpoints(ctx.project!.id, summaryPeriodOf(input), input.limit)),

  // The endpoints with the most errors in the period (by default the last 24 hours)
  errorEndpoints: projectProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(20).default(10),
        ...periodInput,
      })
    )
    .query(({ ctx, input }) => explorer.errorEndpoints(ctx.project!.id, summaryPeriodOf(input), input.limit)),

  // Recent errors
  recentErrors: projectProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(20).default(10),
      })
    )
    .query(({ ctx, input }) => explorer.recentErrors(ctx.project!.id, input.limit)),

  stats: projectProcedure
    .input(
      z.object({
        from: z.string().datetime(),
        to: z.string().datetime(),
        interval: z.enum(['1m', '5m', '15m', '1h', '1d']).default('15m'),
      })
    )
    .query(({ ctx, input }) =>
      explorer.stats(ctx.project!.id, { from: new Date(input.from), to: new Date(input.to) }, input.interval)
    ),
});
