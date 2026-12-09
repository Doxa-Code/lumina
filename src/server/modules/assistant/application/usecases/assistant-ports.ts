import type { AppError } from '../../../../../shared/app-error.js';
import type { ErrorCode } from '../../../../../shared/error-codes.js';
import type { Either } from '../../../../../shared/either.js';
import type { AssistantErrorGroup, AssistantRunbook, AssistantTimeline, ChatMessage, ToolCall } from '../../domain/assistant-prompt.js';
import type { AssistantFailedError, AssistantUnavailableError } from './assistant-errors.js';

/** Whose timeline, and over which period (default: the last 7 days). */
export interface TimelineQuestion {
  projectId: string;
  kind: 'end-user' | 'browser-session';
  identifier: string;
  from?: Date;
  to?: Date;
}

/** A tool the model may call, with the JSON Schema of its arguments. */
export interface AssistantTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** What the model said in one turn: tools to run before it answers, or else its answer. */
export interface ModelTurn {
  text: string;
  toolCalls: ToolCall[];
}

/** `none` makes the model answer with what it has, without calling more tools. */
export type ToolChoice = 'auto' | 'none';

export interface LanguageModel {
  readonly available: boolean;
  complete(messages: readonly ChatMessage[]): Promise<Either<AssistantUnavailableError | AssistantFailedError, string>>;
  converse(messages: readonly ChatMessage[], tools: readonly AssistantTool[], toolChoice?: ToolChoice): Promise<Either<AssistantUnavailableError | AssistantFailedError, ModelTurn>>;
}

/** What a tool answered, as JSON text; a failed tool answers why, and the model reads that too. */
export interface ToolResult {
  ok: boolean;
  content: string;
}

/**
 * The read operations of one project, run as the member who asked: bound to their request, so the same
 * permissions apply as on their screens. Running never throws: a failure is a result.
 */
export interface ProjectTools {
  readonly catalog: readonly AssistantTool[];
  run(call: ToolCall): Promise<ToolResult>;
}

/** What the assistant reads: error groups, their runbooks and timelines, as the other modules tell them. */
export interface AssistantSources {
  errorGroup(projectId: string, errorGroupId: string): Promise<Either<AppError<ErrorCode>, AssistantErrorGroup>>;
  runbooksFor(projectId: string, errorGroupId: string): Promise<AssistantRunbook[]>;
  timeline(subject: TimelineQuestion): Promise<Either<AppError<ErrorCode>, AssistantTimeline>>;
}
