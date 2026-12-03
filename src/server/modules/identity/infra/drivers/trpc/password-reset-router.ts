import { RateLimitedError } from '../../../../../../shared/app-error.js';
import { left } from '../../../../../../shared/either.js';
import { completePasswordResetSchema, requestPasswordResetSchema } from '../../../../../../shared/password-reset-schemas.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { publicProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { CompletePasswordReset } from '../../../application/usecases/complete-password-reset.js';
import type { RequestPasswordReset } from '../../../application/usecases/request-password-reset.js';
import type { FixedWindowRateLimiter } from '../rate-limit/fixed-window-rate-limiter.js';

export interface PasswordResetUseCases {
  requestPasswordReset: RequestPasswordReset;
  completePasswordReset: CompletePasswordReset;
  /** Limits the requests per client address, so nobody floods mailboxes or sweeps emails from one place. */
  passwordResetRequestLimiter: FixedWindowRateLimiter;
}

export class TooManyPasswordResetRequestsError extends RateLimitedError<'TOO_MANY_PASSWORD_RESET_REQUESTS'> {
  constructor(retryAfterSeconds: number) {
    super('TOO_MANY_PASSWORD_RESET_REQUESTS', 'Too many password reset requests from this address.', { retryAfterSeconds });
  }
}

/** Both procedures are public on purpose: who forgot the password cannot sign in. The token is the credential. */
export function createPasswordResetRouter(useCases: PasswordResetUseCases) {
  return router({
    request: publicProcedure.input(requestPasswordResetSchema).mutation(({ ctx, input }) => {
      const retryAfterSeconds = useCases.passwordResetRequestLimiter.attempt(ctx.req.ip ?? 'unknown');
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
