/**
 * Stable codes of the application errors, shared by the server (which returns them) and the client
 * (which shows one message per code, see src/client/lib/error-messages.ts).
 */
export const ERROR_CODES = [
  'EMAIL_INVALID',
  'PASSWORD_RESET_REQUESTED_TOO_RECENTLY',
  'PASSWORD_RESET_TOKEN_INVALID',
  'PASSWORD_RESET_TOKEN_EXPIRED',
  'PASSWORD_RESET_EMAIL_NOT_SENT',
  'UNEXPECTED_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
