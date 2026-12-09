/**
 * Stable codes of the application errors the server can answer with. The transport edge only accepts
 * errors with a code listed here, and the client has one message for each of them
 * (src/client/lib/error-messages.ts).
 */
export const ERROR_CODES = [
  'EMAIL_INVALID',
  'PASSWORD_RESET_TOKEN_INVALID',
  'PASSWORD_RESET_TOKEN_EXPIRED',
  'TOO_MANY_PASSWORD_RESET_REQUESTS',
  'ERROR_GROUPS_NOT_FOUND',
  'ASSIGNEE_NOT_MEMBER',
  'ALERT_NOT_FOUND',
  'ALERT_FIELD_UNKNOWN',
  'ALERT_CALCULATION_FIELD_REQUIRED',
  'ALERT_CALCULATION_FIELD_NOT_NUMERIC',
  'ALERT_WINDOW_OUT_OF_RANGE',
  'ALERT_FREQUENCY_OUT_OF_RANGE',
  'NOTIFICATION_CHANNEL_NOT_FOUND',
  'ATTRIBUTE_FILTER_INVALID',
  'TIMELINE_SUBJECT_INVALID',
  'TIMELINE_PERIOD_INVALID',
  'SEARCH_TERM_INVALID',
  'SERVICE_MAP_PERIOD_INVALID',
  'UNEXPECTED_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
