import { left } from '../../../../../../shared/either.js';
import { completePasswordResetSchema, requestPasswordResetSchema } from '../../../../../../shared/password-reset-schemas.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { publicProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { CompletePasswordReset } from '../../../application/usecases/complete-password-reset.js';
import type { RequestPasswordReset } from '../../../application/usecases/request-password-reset.js';
import type { FixedWindowRateLimiter } from '../rate-limit/fixed-window-rate-limiter.js';
import { TooManyPasswordResetRequestsError } from '../rate-limit/too-many-password-reset-requests-error.js';

export interface PasswordResetUseCases {
  requestPasswordReset: RequestPasswordReset;
  completePasswordReset: CompletePasswordReset;
  /** Limits the requests per client address, so nobody floods mailboxes or sweeps emails from one place. */
  passwordResetRequestLimiter: FixedWindowRateLimiter;
}

/** Both procedures are public on purpose: who forgot the password cannot sign in. The token is the credential. */
export function createPasswordResetRouter(useCases: PasswordResetUseCases) {
  return router({
    request: publicProcedure.input(requestPasswordResetSchema).mutation(({ ctx, input }) => {
      const address = ctx.req.ip;
      if (!address) {
        // Counting every request without an address together would let one client block all the others.
        console.warn('Password reset request without a client address: not rate limited');
      }
      const retryAfterSeconds = address ? useCases.passwordResetRequestLimiter.attempt(address) : 0;
      if (retryAfterSeconds > 0) {
        return unwrap(async () => left(new TooManyPasswordResetRequestsError(retryAfterSeconds)));
      }
      return unwrap(() => useCases.requestPasswordReset.execute(input));
    }),

    complete: publicProcedure
      .input(completePasswordResetSchema)
      .mutation(({ input }) => unwrap(() => useCases.completePasswordReset.execute(input))),
  });
}
