import type { ErrorOccurrence, IdenticalOccurrences } from '../../domain/error-occurrence.js';

export interface ErrorOccurrences {
  /** The error occurrences of the project since the given time, one by one. */
  of(projectId: string, since: Date): Promise<ErrorOccurrence[]>;
  /** Every error occurrence of the project, counted by the ones that read the same: the store counts them, so none is read one by one. */
  identicalOf(projectId: string): Promise<IdenticalOccurrences[]>;
}
