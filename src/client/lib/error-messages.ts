import { ERROR_CODES, type ErrorCode } from '../../shared/error-codes';

/** The one place that turns the code of a server error into what the user reads. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  EMAIL_INVALID: 'Enter a valid email address.',
  PASSWORD_RESET_TOKEN_INVALID: 'This link is no longer valid. It was already used or replaced by a newer one.',
  PASSWORD_RESET_TOKEN_EXPIRED: 'This link has expired.',
  TOO_MANY_PASSWORD_RESET_REQUESTS: 'Too many password reset requests from your network. Try again in a few minutes.',
  ERROR_GROUPS_NOT_FOUND: 'Some of these errors no longer exist. The list was refreshed.',
  ASSIGNEE_NOT_MEMBER: 'Errors can only be assigned to members of this organization.',
  UNEXPECTED_ERROR: 'Something went wrong on our side. Try again in a few minutes.',
};

/** Shown when no application error came back: there is no connection, or the answer is one this client cannot read. */
export const REQUEST_FAILED_MESSAGE = 'We could not complete the request. Check your connection and try again.';

/** The part of a tRPC error that carries the application error (the error formatter of the server puts it there). */
export interface ServerError {
  data?: { appError?: { code: string } | null } | null;
}

const isKnownCode = (code: string): code is ErrorCode => (ERROR_CODES as readonly string[]).includes(code);

export function errorCodeOf(error: ServerError): ErrorCode | null {
  const code = error.data?.appError?.code;
  return code !== undefined && isKnownCode(code) ? code : null;
}

export function errorMessageOf(error: ServerError): string {
  const code = errorCodeOf(error);
  return code ? ERROR_MESSAGES[code] : REQUEST_FAILED_MESSAGE;
}
