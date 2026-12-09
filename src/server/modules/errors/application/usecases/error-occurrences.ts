import type { ErrorOccurrence } from '../../domain/error-occurrence.js';

export interface ErrorOccurrences {
  /** The error occurrences of the project since the given time, or all of them when it is null. */
  of(projectId: string, since: Date | null): Promise<ErrorOccurrence[]>;
}
