import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { ExplainErrorGroup, GetAssistantStatus, SummarizeTimeline } from '../../../application/usecases/ask-assistant.js';

export interface AssistantUseCases {
  getAssistantStatus: GetAssistantStatus;
  explainErrorGroup: ExplainErrorGroup;
  summarizeTimeline: SummarizeTimeline;
}

/** The support assistant: explains an error group, sums up what an end user went through. */
export function createAssistantRouter(useCases: AssistantUseCases) {
  return router({
    status: projectProcedure.query(() => unwrap(async () => right(useCases.getAssistantStatus.execute()))),

    explainErrorGroup: projectProcedure
      .input(z.object({ errorGroupId: z.string().uuid() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.explainErrorGroup.execute({ projectId: ctx.project.id, ...input }))),

    summarizeTimeline: projectProcedure
      .input(z.object({ kind: z.enum(['end-user', 'browser-session']), identifier: z.string(), from: z.coerce.date().optional(), to: z.coerce.date().optional() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.summarizeTimeline.execute({ projectId: ctx.project.id, ...input }))),
  });
}
