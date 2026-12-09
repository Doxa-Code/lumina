import type { ErrorOccurrence } from '../../domain/error-occurrence.js';

/** Turns an occurrence into the fingerprint of its error: the same for every occurrence of the same error. */
export interface ErrorFingerprints {
  of(occurrence: ErrorOccurrence): string;
}
