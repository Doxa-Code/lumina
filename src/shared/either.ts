/**
 * Either: the result of an operation that can fail, without exceptions.
 * Left holds the error, Right holds the value. Lives in `shared` so the domain can use it.
 */
export interface Left<L> {
  readonly ok: false;
  readonly error: L;
}

export interface Right<R> {
  readonly ok: true;
  readonly value: R;
}

export type Either<L, R> = Left<L> | Right<R>;

export const left = <L>(error: L): Left<L> => ({ ok: false, error });

export function right(): Right<void>;
export function right<R>(value: R): Right<R>;
export function right<R>(value?: R): Right<R | undefined> {
  return { ok: true, value };
}

export const isLeft = <L, R>(result: Either<L, R>): result is Left<L> => !result.ok;
export const isRight = <L, R>(result: Either<L, R>): result is Right<R> => result.ok;

export const map = <L, R, T>(result: Either<L, R>, transform: (value: R) => T): Either<L, T> =>
  result.ok ? right(transform(result.value)) : result;

export const flatMap = <L, R, L2, T>(result: Either<L, R>, next: (value: R) => Either<L2, T>): Either<L | L2, T> =>
  result.ok ? next(result.value) : result;

/** Collects every Right or returns the first Left (e.g. validating a list of items). */
export function all<L, R>(results: ReadonlyArray<Either<L, R>>): Either<L, R[]> {
  const values: R[] = [];
  for (const result of results) {
    if (!result.ok) return result;
    values.push(result.value);
  }
  return right(values);
}
