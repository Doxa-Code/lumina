import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { GetServiceDependencies } from '../../../application/usecases/get-service-dependencies.js';
import type { ListSpanLogs } from '../../../application/usecases/list-span-logs.js';

export interface ServicesUseCases {
  getServiceDependencies: GetServiceDependencies;
}

export interface SpansUseCases {
  listSpanLogs: ListSpanLogs;
}

/** The services of the project and how they depend on each other: what the service map draws. */
export function createServicesRouter(useCases: ServicesUseCases) {
  return router({
    dependencies: projectProcedure
      .input(z.object({ from: z.coerce.date(), to: z.coerce.date() }))
      .query(({ ctx, input }) =>
        unwrap(() => useCases.getServiceDependencies.execute({ projectId: ctx.project.id, from: input.from, to: input.to })),
      ),
  });
}

/** OpenTelemetry ids, in hex: 16 bytes for a trace, 8 for a span. */
const traceIdSchema = z.string().regex(/^[0-9a-f]{32}$/i);
const spanIdSchema = z.string().regex(/^[0-9a-f]{16}$/i);

/** What correlates with one span of a trace. */
export function createSpansRouter(useCases: SpansUseCases) {
  return router({
    logs: projectProcedure
      .input(z.object({ traceId: traceIdSchema, spanId: spanIdSchema }))
      .query(({ ctx, input }) =>
        unwrap(async () => right(await useCases.listSpanLogs.execute({ projectId: ctx.project.id, ...input }))),
      ),
  });
}
