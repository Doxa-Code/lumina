import { TRPCError } from '@trpc/server';
import { type AppError, type ErrorKind, type ErrorParams, TRPC_CODE, UnexpectedError } from '../../../../../shared/app-error.js';
import { type Either, left } from '../../../../../shared/either.js';
import type { ErrorCode } from '../../../../../shared/error-codes.js';

/** An application error the client knows about: its code has a message there. */
type AnswerableError = AppError<ErrorCode>;

/** The tRPC error of an application error. It keeps the error, so the error formatter can tell the client its code. */
class TransportError extends TRPCError {
  constructor(readonly appError: AnswerableError) {
    super({ code: TRPC_CODE[appError.kind], message: appError.message });
  }
}

/** What the client learns about an application error: enough to pick a message, never the internals. */
export interface ExposedAppError {
  code: ErrorCode;
  kind: ErrorKind;
  params: ErrorParams;
}

export function appErrorOf(error: TRPCError): ExposedAppError | null {
  if (!(error instanceof TransportError)) return null;
  const { code, kind, params } = error.appError;
  return { code, kind, params };
}

/**
 * The transport edge: runs a use case and returns its value, or answers its error with the status of its kind.
 * tRPC only sets the status of an answer by throwing, so this is the one place of the server that throws.
 */
export async function unwrap<E extends AnswerableError, T>(run: () => Promise<Either<E, T>>): Promise<T> {
  const result = await Promise.resolve()
    .then(run)
    .catch((cause: unknown) => left(new UnexpectedError(cause)));
  if (result.ok) return result.value;

  if (result.error instanceof UnexpectedError) {
    console.error('Unexpected error:', result.error.cause);
  }
  throw new TransportError(result.error);
}
