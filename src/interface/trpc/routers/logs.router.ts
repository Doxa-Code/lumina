import { z } from 'zod';
import { router, projectProcedure } from '../../../server/kernel/infra/drivers/trpc/trpc.js';
import { db } from '../../../infrastructure/database/connection.js';
import { logs } from '../../../infrastructure/database/schema/index.js';
import { eq, and, desc, gte, lte, sql, like } from 'drizzle-orm';
import { attributeFiltersSchema } from '../../../shared/attribute-filter.js';
import { hasAllAttributes } from '../../../server/modules/support/infra/db/attribute-conditions.js';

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
    .query(async ({ ctx, input }) => {
      const projectId = ctx.project!.id;

      const conditions = [eq(logs.projectId, projectId)];

      if (input.from) {
        conditions.push(gte(logs.timestamp, new Date(input.from)));
      }
      if (input.to) {
        conditions.push(lte(logs.timestamp, new Date(input.to)));
      }
      if (input.serviceName) {
        conditions.push(like(logs.serviceName, `%${input.serviceName}%`));
      }
      if (input.severityNumber) {
        conditions.push(gte(sql`CAST(${logs.severityNumber} AS INTEGER)`, input.severityNumber));
      }
      if (input.traceId) {
        conditions.push(eq(logs.traceId, input.traceId));
      }
      if (input.search) {
        conditions.push(like(logs.body, `%${input.search}%`));
      }
      const attributeCondition = hasAllAttributes([logs.attributes, logs.resourceAttributes], input.attributes);
      if (attributeCondition) {
        conditions.push(attributeCondition);
      }

      const result = await db
        .select()
        .from(logs)
        .where(and(...conditions))
        .orderBy(desc(logs.timestamp))
        .limit(input.limit)
        .offset(input.offset);

      return result.map((log) => ({
        id: log.id,
        projectId: log.projectId,
        traceId: log.traceId,
        spanId: log.spanId,
        serviceName: log.serviceName,
        serviceNamespace: log.serviceNamespace,
        timestamp: log.timestamp.toISOString(),
        observedTimestamp: log.observedTimestamp.toISOString(),
        severityNumber: parseInt(log.severityNumber, 10),
        severityText: log.severityText,
        body: log.body,
        attributes: log.attributes,
        resourceAttributes: log.resourceAttributes,
      }));
    }),

  get: projectProcedure
    .input(
      z.object({
        logId: z.string().uuid(),
      })
    )
    .query(async ({ ctx, input }) => {
      const projectId = ctx.project!.id;

      const log = await db.query.logs.findFirst({
        where: and(eq(logs.id, input.logId), eq(logs.projectId, projectId)),
      });

      if (!log) {
        return null;
      }

      return {
        id: log.id,
        projectId: log.projectId,
        traceId: log.traceId,
        spanId: log.spanId,
        serviceName: log.serviceName,
        serviceNamespace: log.serviceNamespace,
        timestamp: log.timestamp.toISOString(),
        observedTimestamp: log.observedTimestamp.toISOString(),
        severityNumber: parseInt(log.severityNumber, 10),
        severityText: log.severityText,
        body: log.body,
        attributes: log.attributes,
        resourceAttributes: log.resourceAttributes,
      };
    }),
});
