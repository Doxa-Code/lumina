import { RateLimitedError } from '../../../../../../shared/app-error.js';

export class TooManyPasswordResetRequestsError extends RateLimitedError<'TOO_MANY_PASSWORD_RESET_REQUESTS'> {
  constructor(retryAfterSeconds: number) {
    super('TOO_MANY_PASSWORD_RESET_REQUESTS', 'Too many password reset requests from this address.', { retryAfterSeconds });
  }
}
