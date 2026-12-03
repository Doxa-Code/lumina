/** Routes of the password reset in the client. The email links to the completion page, with the token in the query string. */
export const PASSWORD_RESET_REQUEST_PATH = '/password-reset';
export const PASSWORD_RESET_COMPLETION_PATH = '/password-reset/complete';
export const PASSWORD_RESET_TOKEN_PARAM = 'token';

/** `appUrl` is the public address of the app, validated when the server starts. */
export function passwordResetLink(appUrl: string, token: string): string {
  const link = new URL(PASSWORD_RESET_COMPLETION_PATH, appUrl);
  link.searchParams.set(PASSWORD_RESET_TOKEN_PARAM, token);
  return link.toString();
}
