import type { AppError } from '../../../../../shared/app-error.js';
import type { ErrorCode } from '../../../../../shared/error-codes.js';
import type { Either } from '../../../../../shared/either.js';
import type { AssistantErrorGroup, AssistantRunbook, AssistantTimeline, ChatMessage } from '../../domain/assistant-prompt.js';
import type { AssistantFailedError, AssistantUnavailableError } from './assistant-errors.js';

/** Whose timeline, and over which period (default: the last 7 days). */
export interface TimelineQuestion {
  projectId: string;
  kind: 'end-user' | 'browser-session';
  identifier: string;
  from?: Date;
  to?: Date;
}

export interface LanguageModel {
  readonly available: boolean;
  complete(messages: readonly ChatMessage[]): Promise<Either<AssistantUnavailableError | AssistantFailedError, string>>;
}

/** What the assistant reads: error groups, their runbooks and timelines, as the other modules tell them. */
export interface AssistantSources {
  errorGroup(projectId: string, errorGroupId: string): Promise<Either<AppError<ErrorCode>, AssistantErrorGroup>>;
  runbooksFor(projectId: string, errorGroupId: string): Promise<AssistantRunbook[]>;
  timeline(subject: TimelineQuestion): Promise<Either<AppError<ErrorCode>, AssistantTimeline>>;
}
