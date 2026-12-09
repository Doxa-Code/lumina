import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { GetSessionRecording } from '../../../application/usecases/get-session-recording.js';
import type { ListSourceMaps } from '../../../application/usecases/list-source-maps.js';
import type { SymbolicateStack } from '../../../application/usecases/symbolicate-stack.js';

export interface BrowserUseCases {
  getSessionRecording: GetSessionRecording;
  listSourceMaps: ListSourceMaps;
  symbolicateStack: SymbolicateStack;
}

/** What the screens read about the browser application: recordings, uploaded source maps, original stacks. */
export function createBrowserRouter(useCases: BrowserUseCases) {
  return router({
    recording: projectProcedure
      .input(z.object({ sessionId: z.string().max(128) }))
      .query(({ ctx, input }) => unwrap(() => useCases.getSessionRecording.execute({ projectId: ctx.project.id, sessionId: input.sessionId }))),

    sourceMaps: projectProcedure.query(({ ctx }) => unwrap(async () => right(await useCases.listSourceMaps.execute({ projectId: ctx.project.id })))),

    symbolicate: projectProcedure
      .input(z.object({ release: z.string().max(100), stack: z.string().max(50_000) }))
      .query(({ ctx, input }) => unwrap(() => useCases.symbolicateStack.execute({ projectId: ctx.project.id, ...input }))),
  });
}
