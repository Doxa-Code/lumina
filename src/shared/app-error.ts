/**
 * Application errors as values: never thrown, returned inside an Either.
 * `kind` picks the transport status, `code` is stable for the client messages, `message` is English for logs.
 */
export const ERROR_KINDS = [
  'VALIDATION',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'BUSINESS_RULE',
  'RATE_LIMITED',
  'EXTERNAL_SERVICE',
  'UNEXPECTED',
] as const;

export type ErrorKind = (typeof ERROR_KINDS)[number];
export type ErrorParams = Readonly<Record<string, string | number | boolean | null>>;

export abstract class AppError<Code extends string = string> {
  abstract readonly kind: ErrorKind;

  constructor(
    readonly code: Code,
    readonly message: string,
    readonly params: ErrorParams = {},
  ) {}
}

export class ValidationError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'VALIDATION' as const;

  constructor(code: Code, message: string, params: ErrorParams = {}, readonly fieldErrors: Readonly<Record<string, string>> = {}) {
    super(code, message, params);
  }
}

export class UnauthenticatedError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'UNAUTHENTICATED' as const;
}

export class ForbiddenError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'FORBIDDEN' as const;
}

export class NotFoundError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'NOT_FOUND' as const;
}

export class ConflictError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'CONFLICT' as const;
}

export class BusinessRuleError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'BUSINESS_RULE' as const;
}

export class RateLimitedError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'RATE_LIMITED' as const;
}

export class ExternalServiceError<Code extends string = string> extends AppError<Code> {
  readonly kind = 'EXTERNAL_SERVICE' as const;
}

/** A bug: the edge logs it and answers a generic message, never the internals. */
export class UnexpectedError extends AppError<'UNEXPECTED_ERROR'> {
  readonly kind = 'UNEXPECTED' as const;

  constructor(readonly cause: unknown) {
    super('UNEXPECTED_ERROR', 'Unexpected error.');
  }
}

/** The single status map, used by the transport edge (tRPC / HTTP). */
export const HTTP_STATUS: Readonly<Record<ErrorKind, number>> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  BUSINESS_RULE: 422,
  RATE_LIMITED: 429,
  EXTERNAL_SERVICE: 502,
  UNEXPECTED: 500,
};

export const TRPC_CODE = {
  VALIDATION: 'BAD_REQUEST',
  UNAUTHENTICATED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  BUSINESS_RULE: 'UNPROCESSABLE_CONTENT',
  RATE_LIMITED: 'TOO_MANY_REQUESTS',
  EXTERNAL_SERVICE: 'BAD_GATEWAY',
  UNEXPECTED: 'INTERNAL_SERVER_ERROR',
} as const satisfies Readonly<Record<ErrorKind, string>>;
