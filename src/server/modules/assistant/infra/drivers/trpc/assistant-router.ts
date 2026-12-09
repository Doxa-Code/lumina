import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { Context } from '../../../../../kernel/infra/drivers/trpc/context.js';
import type { ExplainErrorGroup, GetAssistantStatus, SummarizeTimeline } from '../../../application/usecases/ask-assistant.js';
import type { AskProjectAssistant } from '../../../application/usecases/ask-project-assistant.js';
import type { ProjectTools } from '../../../application/usecases/assistant-ports.js';

export interface AssistantUseCases {
  getAssistantStatus: GetAssistantStatus;
  explainErrorGroup: ExplainErrorGroup;
  summarizeTimeline: SummarizeTimeline;
  askProjectAssistant: AskProjectAssistant;
}

/** The tools of the project, bound to the request of the member who asks. */
export type ProjectToolsOf = (context: Context) => ProjectTools;

/** A conversation is cut by the domain; this only bounds what one request may carry. */
const conversationInput = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(20_000) }))
    .min(1)
    .max(200),
});

/**
 * The assistant: explains an error group, sums up what an end user went through, and answers questions about
 * the project by reading it with the tools of the member who asks.
 */
export function createAssistantRouter(useCases: AssistantUseCases, projectToolsOf: ProjectToolsOf) {
  return router({
    status: projectProcedure.query(() => unwrap(async () => right(useCases.getAssistantStatus.execute()))),

    explainErrorGroup: projectProcedure
      .input(z.object({ errorGroupId: z.string().uuid() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.explainErrorGroup.execute({ projectId: ctx.project.id, ...input }))),

    summarizeTimeline: projectProcedure
      .input(z.object({ kind: z.enum(['end-user', 'browser-session']), identifier: z.string(), from: z.coerce.date().optional(), to: z.coerce.date().optional() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.summarizeTimeline.execute({ projectId: ctx.project.id, ...input }))),

    ask: projectProcedure.input(conversationInput).mutation(({ ctx, input }) =>
      unwrap(() =>
        useCases.askProjectAssistant.execute({
          project: { name: ctx.project.name, environment: ctx.project.environment },
          messages: input.messages,
          tools: projectToolsOf(ctx),
        }),
      ),
    ),
  });
}
