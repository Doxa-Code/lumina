import { z } from 'zod';
import { startOfRange } from '../../../shared/time-range';
import { router, projectProcedure } from '../../../server/kernel/infra/drivers/trpc/trpc';
import { db } from '../../../infrastructure/database/connection';
import { telemetry } from '../../../infrastructure/database/telemetry-connection';
import { savedQueries } from '../../../infrastructure/database/schema/query';
import { ClickHouseAlertQueryRunner } from '../../../server/modules/alerts/infra/db/clickhouse-alert-query-runner';
import { alertQueryOf, resultRowsOf, savedQueryConfigSchema as queryConfigSchema } from '../../../shared/saved-query';
import { eq, desc, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';

const queryRunner = new ClickHouseAlertQueryRunner(telemetry);

export const queriesRouter = router({
  execute: projectProcedure
    .input(queryConfigSchema)
    .mutation(async ({ input, ctx }) => {
      const now = new Date();
      const period = { from: startOfRange(input.timeRange, now), to: now };
      // The builder's query runs as an alert query: the same fields, filters and calculations.
      const totals = await queryRunner.totals(ctx.project.id, alertQueryOf(input), period);
      return resultRowsOf(input, totals);
    }),

  save: projectProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        config: queryConfigSchema,
      })
    )
    .mutation(async ({ input, ctx }) => {
      const id = randomUUID();

      await db.insert(savedQueries).values({
        id,
        projectId: ctx.project.id,
        createdBy: ctx.user!.id,
        name: input.name,
        description: input.description || null,
        datasets: [input.config.dataSource],
        filters: input.config.filters,
        aggregations: [{ type: input.config.aggregation, field: input.config.aggregationField }],
        groupBy: input.config.groupBy,
        orderBy: [],
      });

      return { id };
    }),

  list: projectProcedure.query(async ({ ctx }) => {
    const queries = await db
      .select()
      .from(savedQueries)
      .where(eq(savedQueries.projectId, ctx.project.id))
      .orderBy(desc(savedQueries.createdAt))
      .limit(50);

    return queries.map((q) => ({
      id: q.id,
      name: q.name,
      description: q.description,
      config: {
        dataSource: (q.datasets as string[])?.[0] || 'traces',
        filters: q.filters,
        aggregations: q.aggregations,
        groupBy: q.groupBy,
      },
      createdAt: q.createdAt.toISOString(),
    }));
  }),

  get: projectProcedure
    .input(z.object({ queryId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      const [query] = await db
        .select()
        .from(savedQueries)
        .where(
          and(
            eq(savedQueries.id, input.queryId),
            eq(savedQueries.projectId, ctx.project.id)
          )
        )
        .limit(1);

      if (!query) return null;

      return {
        id: query.id,
        name: query.name,
        description: query.description,
        config: {
          dataSource: (query.datasets as string[])?.[0] || 'traces',
          filters: query.filters,
          aggregations: query.aggregations,
          groupBy: query.groupBy,
        },
        createdAt: query.createdAt.toISOString(),
      };
    }),

  delete: projectProcedure
    .input(z.object({ queryId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await db
        .delete(savedQueries)
        .where(
          and(
            eq(savedQueries.id, input.queryId),
            eq(savedQueries.projectId, ctx.project.id)
          )
        );

      return { success: true };
    }),
});
