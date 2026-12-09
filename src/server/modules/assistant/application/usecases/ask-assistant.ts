import type { AppError } from '../../../../../shared/app-error.js';
import type { ErrorCode } from '../../../../../shared/error-codes.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { explainErrorGroupPrompt, summarizeTimelinePrompt } from '../../domain/assistant-prompt.js';
import type { AssistantAnswer } from '../dto/assistant-dto.js';
import { AssistantUnavailableError } from './assistant-errors.js';
import type { AssistantSources, LanguageModel, TimelineQuestion } from './assistant-ports.js';

/** Whether the screens offer the assistant. */
export class GetAssistantStatus {
  constructor(private readonly model: LanguageModel) {}

  execute(): { available: boolean } {
    return { available: this.model.available };
  }
}

/** What an error group means, what it does to the customer and what to do, from its facts and runbooks. */
export class ExplainErrorGroup {
  constructor(
    private readonly sources: AssistantSources,
    private readonly model: LanguageModel,
  ) {}

  async execute(input: { projectId: string; errorGroupId: string }): Promise<Either<AppError<ErrorCode>, AssistantAnswer>> {
    if (!this.model.available) return left(new AssistantUnavailableError());
    const errorGroup = await this.sources.errorGroup(input.projectId, input.errorGroupId);
    if (!errorGroup.ok) return errorGroup;
    const runbooks = await this.sources.runbooksFor(input.projectId, input.errorGroupId);
    const text = await this.model.complete(explainErrorGroupPrompt(errorGroup.value, runbooks));
    return text.ok ? right({ text: text.value }) : text;
  }
}

/** The story of what an end user or a browser session went through, for the agent answering their ticket. */
export class SummarizeTimeline {
  constructor(
    private readonly sources: AssistantSources,
    private readonly model: LanguageModel,
  ) {}

  async execute(input: TimelineQuestion): Promise<Either<AppError<ErrorCode>, AssistantAnswer>> {
    if (!this.model.available) return left(new AssistantUnavailableError());
    const timeline = await this.sources.timeline(input);
    if (!timeline.ok) return timeline;
    const text = await this.model.complete(summarizeTimelinePrompt(timeline.value));
    return text.ok ? right({ text: text.value }) : text;
  }
}
