import type { Response } from 'express';
import { type AppError, HTTP_STATUS } from '../../../../../shared/app-error.js';
import type { Either } from '../../../../../shared/either.js';

/** Answers a REST request with the value of a use case, or with the status, code and params of its error. */
export function sendEither<T>(res: Response, result: Either<AppError, T>, successStatus = 200): void {
  if (result.ok) {
    res.status(successStatus).json(result.value);
    return;
  }
  res.status(HTTP_STATUS[result.error.kind]).json({ code: result.error.code, error: result.error.message, params: result.error.params });
}

/** The 400 of a body that does not have the shape the endpoint reads. */
export function sendInvalidBody(res: Response, code: string, issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>): void {
  res.status(400).json({ code, error: issues.map((issue) => `${issue.path.map(String).join('.')}: ${issue.message}`).join('; ') });
}
