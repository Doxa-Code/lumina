import { ERROR_CODES, type ErrorCode } from '../../shared/error-codes';

/** The one place that turns the code of a server error into what the user reads. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  EMAIL_INVALID: 'Enter a valid email address.',
  PASSWORD_RESET_TOKEN_INVALID: 'This link is no longer valid. It was already used or replaced by a newer one.',
  PASSWORD_RESET_TOKEN_EXPIRED: 'This link has expired.',
  TOO_MANY_PASSWORD_RESET_REQUESTS: 'Too many password reset requests from your network. Try again in a few minutes.',
  USER_NAME_INVALID: 'Enter a name of up to 255 characters.',
  USER_NOT_FOUND: 'Your account no longer exists. Sign in again.',
  CURRENT_PASSWORD_INCORRECT: 'The current password is not correct.',
  EMAIL_TAKEN: 'Another account already uses this email.',
  USER_CHANGED_MEANWHILE: 'Your account was changed somewhere else at the same time. Reload the page and try again.',
  ERROR_GROUPS_NOT_FOUND: 'Some of these errors no longer exist. The list was refreshed.',
  ASSIGNEE_NOT_MEMBER: 'Errors can only be assigned to members of this organization.',
  ALERT_NOT_FOUND: 'This alert no longer exists in the project.',
  ALERT_FIELD_UNKNOWN: 'The query uses a field its dataset does not have. Pick a field from the list or write an attribute as @name.',
  ALERT_CALCULATION_FIELD_REQUIRED: 'Choose the field the calculation reads.',
  ALERT_CALCULATION_FIELD_NOT_NUMERIC: 'The calculation needs a field that holds numbers.',
  ALERT_WINDOW_OUT_OF_RANGE: 'The window must be from 1 minute to 1 day.',
  ALERT_FREQUENCY_OUT_OF_RANGE: 'The frequency must be from 1 minute to 1 day.',
  NOTIFICATION_CHANNEL_NOT_FOUND: 'One of the channels no longer exists. Pick the channels again.',
  ATTRIBUTE_FILTER_INVALID: 'Write an attribute filter as key=value, for example enduser.id=42.',
  TIMELINE_SUBJECT_INVALID: 'Enter an identifier with up to 256 characters.',
  TIMELINE_PERIOD_INVALID: 'Pick a period that starts before it ends and spans at most 31 days.',
  SEARCH_TERM_INVALID: 'Type at least 2 characters to search.',
  SERVICE_MAP_PERIOD_INVALID: 'Pick a period that starts before it ends and spans at most 7 days.',
  DASHBOARD_NOT_FOUND: 'This dashboard no longer exists, or it is private to another member.',
  WIDGET_NOT_FOUND: 'This widget is no longer on the dashboard. Reload the page.',
  DASHBOARD_NAME_INVALID: 'Give the dashboard a name of up to 255 characters.',
  WIDGET_QUERY_REQUIRED: 'Choose what the widget charts before saving it.',
  DASHBOARD_OWNER_ONLY: 'Only the owner of this dashboard can change who sees it.',
  LOG_QUERY_INVALID: 'Check the search: close quotes and /regular expressions/, give every field a value, and compare with > or < only numbers and levels.',
  LOG_SEARCH_PERIOD_INVALID: 'Pick a period that starts before it ends and spans at most 31 days.',
  LOG_DROP_RULE_INVALID: 'Enter a value of up to 255 characters. A field is an attribute key, such as user.password.',
  LOG_DROP_RULE_DUPLICATE: 'This rule already exists.',
  LOG_DROP_RULE_NOT_FOUND: 'This rule no longer exists. Reload the page.',
  LOG_DROP_RULES_LIMIT: 'A project can have up to 50 drop rules. Remove one before adding another.',
  DEPLOYMENT_INVALID: 'Check the deployment: service and version are required, a version has up to 100 characters and a commit is 7 to 40 hexadecimal characters.',
  FILE_STORAGE_UNAVAILABLE: 'File storage is not configured on this server, so files cannot be kept. Ask an administrator to set S3_* variables.',
  SOURCE_MAP_INVALID: 'Check the source map: a release of up to 100 characters, the URL of the minified file and a source map v3 of up to 20 MB.',
  SESSION_RECORDING_INVALID: 'The recording was not kept: it needs a session id, a sequence and up to 5000 events.',
  UPTIME_MONITOR_INVALID: 'Check the monitor: a name, an http(s) URL, a status range from 100 to 599, an interval of 1 to 60 minutes and a timeout of 1 to 30 seconds.',
  UPTIME_MONITOR_NOT_FOUND: 'This monitor no longer exists. Reload the page.',
  STATUS_PAGE_INVALID: 'Check the status page: an address of 3 to 60 lowercase letters, digits and hyphens, and a title of up to 120 characters.',
  STATUS_PAGE_SLUG_TAKEN: 'Another project already uses this address. Pick another one.',
  STATUS_PAGE_NOT_FOUND: 'There is no published status page at this address.',
  STATUS_INCIDENT_INVALID: 'Give the incident a title of up to 200 characters and a message.',
  STATUS_INCIDENT_RESOLVED: 'This incident is resolved. Open a new incident instead.',
  STATUS_INCIDENT_NOT_FOUND: 'This incident no longer exists. Reload the page.',
  RUNBOOK_INVALID: 'Check the runbook: a title, the steps, and an error text of at least 3 characters when you set one.',
  RUNBOOK_NOT_FOUND: 'This runbook no longer exists. Reload the page.',
  HELPDESK_WEBHOOK_INVALID: 'The webhook must be an https URL (http only on localhost).',
  HELPDESK_NOT_CONFIGURED: 'Set up the help desk webhook of this project first, in Settings.',
  HELPDESK_UNREACHABLE: 'The help desk did not accept the ticket. Check the webhook and try again.',
  HELPDESK_TICKET_URL_INVALID: 'Paste the full link of the ticket, starting with https://.',
  ASSISTANT_UNAVAILABLE: 'The assistant is not set up on this server.',
  ASSISTANT_FAILED: 'The assistant could not answer now. Try again in a moment.',
  ASSISTANT_QUESTION_INVALID: 'Write a question of up to 2,000 characters.',
  OAUTH_CLIENT_NOT_FOUND: 'This app is not registered with Tracklime. Start the connection again from the app.',
  OAUTH_REDIRECT_URI_NOT_REGISTERED: 'This app asked to send you to an address it did not register, so the connection was stopped.',
  OAUTH_AUTHORIZATION_REQUEST_INVALID: 'This app sent an incomplete connection request. Start the connection again from the app.',
  MCP_CONNECTION_NOT_FOUND: 'This connection no longer exists. The list was refreshed.',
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
