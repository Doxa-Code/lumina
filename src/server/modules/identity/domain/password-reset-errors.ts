import { BusinessRuleError, RateLimitedError } from '../../../../shared/app-error.js';

/** Another password reset was requested for the same user moments ago. */
export class PasswordResetRequestedTooRecentlyError extends RateLimitedError<'PASSWORD_RESET_REQUESTED_TOO_RECENTLY'> {
  constructor(retryAfterSeconds: number) {
    super('PASSWORD_RESET_REQUESTED_TOO_RECENTLY', 'A password reset was requested moments ago.', { retryAfterSeconds });
  }
}

/** The token is not the one of a pending password reset: it never existed, was replaced or was already used. */
export class PasswordResetTokenInvalidError extends BusinessRuleError<'PASSWORD_RESET_TOKEN_INVALID'> {
  constructor() {
    super('PASSWORD_RESET_TOKEN_INVALID', 'The password reset token is invalid or was already used.');
  }
}

export class PasswordResetTokenExpiredError extends BusinessRuleError<'PASSWORD_RESET_TOKEN_EXPIRED'> {
  constructor() {
    super('PASSWORD_RESET_TOKEN_EXPIRED', 'The password reset token has expired.');
  }
}
