import { completePasswordResetSchema, requestPasswordResetSchema } from '../../../../../../shared/password-reset-schemas.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { publicProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { CompletePasswordReset } from '../../../application/usecases/complete-password-reset.js';
import type { RequestPasswordReset } from '../../../application/usecases/request-password-reset.js';

export interface PasswordResetUseCases {
  requestPasswordReset: RequestPasswordReset;
  completePasswordReset: CompletePasswordReset;
}

/** Both procedures are public on purpose: who forgot the password cannot sign in. The token is the credential. */
export function createPasswordResetRouter(useCases: PasswordResetUseCases) {
  return router({
    request: publicProcedure
      .input(requestPasswordResetSchema)
      .mutation(({ input }) => unwrap(() => useCases.requestPasswordReset.execute(input))),

    complete: publicProcedure
      .input(completePasswordResetSchema)
      .mutation(({ input }) => unwrap(() => useCases.completePasswordReset.execute(input))),
  });
}
