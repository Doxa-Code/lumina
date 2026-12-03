import { TRPCError } from '@trpc/server';
import { getHTTPStatusCodeFromError } from '@trpc/server/http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type AppError,
  BusinessRuleError,
  ConflictError,
  type ErrorKind,
  ExternalServiceError,
  ForbiddenError,
  HTTP_STATUS,
  NotFoundError,
  RateLimitedError,
  UnauthenticatedError,
  ValidationError,
} from '../../../../../shared/app-error.js';
import { left, right } from '../../../../../shared/either.js';
import type { ErrorCode } from '../../../../../shared/error-codes.js';
import { appErrorOf, unwrap } from './to-transport-error.js';

/** Stands for the code of a kind that no use case answers yet (the edge only takes codes of the catalog). */
const someCode = (code: string) => code as ErrorCode;

const ERRORS: Record<Exclude<ErrorKind, 'UNEXPECTED'>, AppError<ErrorCode>> = {
  VALIDATION: new ValidationError('EMAIL_INVALID', 'The email address is not valid.'),
  UNAUTHENTICATED: new UnauthenticatedError(someCode('SESSION_EXPIRED'), 'The session has expired.'),
  FORBIDDEN: new ForbiddenError(someCode('PROJECT_ACCESS_DENIED'), 'The user has no access to the project.'),
  NOT_FOUND: new NotFoundError(someCode('PROJECT_NOT_FOUND'), 'The project does not exist.'),
  CONFLICT: new ConflictError(someCode('EMAIL_ALREADY_REGISTERED'), 'The email is already registered.'),
  BUSINESS_RULE: new BusinessRuleError('PASSWORD_RESET_TOKEN_EXPIRED', 'The password reset token has expired.'),
  RATE_LIMITED: new RateLimitedError(someCode('TOO_MANY_ATTEMPTS'), 'Too many attempts.', { retryAfterSeconds: 40 }),
  EXTERNAL_SERVICE: new ExternalServiceError('PASSWORD_RESET_EMAIL_NOT_SENT', 'The password reset email could not be sent.'),
};

/** What the edge throws for the given use case result. */
const thrownBy = (run: Parameters<typeof unwrap>[0]): Promise<unknown> =>
  unwrap(run).then(
    () => null,
    (error: unknown) => error,
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe('unwrap', () => {
  it('returns the value of a use case that succeeded', async () => {
    expect(await unwrap(async () => right({ id: 'p1' }))).toEqual({ id: 'p1' });
  });

  it.each(Object.entries(ERRORS))('answers a %s error with the status of its kind, its message and its code', async (kind, appError) => {
    const thrown = await thrownBy(async () => left(appError));

    expect(thrown).toBeInstanceOf(TRPCError);
    const error = thrown as TRPCError;
    expect(getHTTPStatusCodeFromError(error)).toBe(HTTP_STATUS[kind as ErrorKind]);
    expect(error.message).toBe(appError.message);
    expect(appErrorOf(error)).toEqual({ code: appError.code, kind, params: appError.params });
  });

  it('answers a failure nobody expected with 500 and a generic message, and keeps the details in the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cause = new Error('connect ECONNREFUSED 10.0.0.5:5432');

    const thrown = (await thrownBy(async () => Promise.reject(cause))) as TRPCError;

    expect(getHTTPStatusCodeFromError(thrown)).toBe(500);
    expect(thrown.message).toBe('Unexpected error.');
    expect(appErrorOf(thrown)).toEqual({ code: 'UNEXPECTED_ERROR', kind: 'UNEXPECTED', params: {} });
    expect(log).toHaveBeenCalledWith('Unexpected error:', cause);
  });
});

describe('appErrorOf', () => {
  it('has nothing to tell about a tRPC error that did not come from an application error', () => {
    expect(appErrorOf(new TRPCError({ code: 'BAD_REQUEST', message: 'Invalid input' }))).toBeNull();
  });
});
