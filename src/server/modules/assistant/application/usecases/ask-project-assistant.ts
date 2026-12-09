import type { AppError } from '../../../../../shared/app-error.js';
import type { ErrorCode } from '../../../../../shared/error-codes.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { type AssistantProject, type ChatMessage, projectAssistantPrompt, type ToolCall, toolResultMessage } from '../../domain/assistant-prompt.js';
import { type ConversationMessage, ProjectConversation } from '../../domain/project-conversation.js';
import type { ProjectAssistantAnswer } from '../dto/assistant-dto.js';
import { AssistantFailedError, AssistantUnavailableError } from './assistant-errors.js';
import type { LanguageModel, ProjectTools, ToolResult } from './assistant-ports.js';

/** The conversation so far, and the tools of the project bound to the member who asks. */
export interface ProjectQuestion {
  project: AssistantProject;
  messages: readonly ConversationMessage[];
  tools: ProjectTools;
}

/** Rounds of tools the model may ask for before it must answer with what it found. */
const TOOL_ROUNDS = 6;
/** Tools run in one round; the model is told the others were not run. */
const TOOLS_PER_ROUND = 8;

const NOT_RUN: ToolResult = {
  ok: false,
  content: JSON.stringify({ error: 'NOT_RUN', message: `At most ${TOOLS_PER_ROUND} tools run at once: ask again for this one.` }),
};

/**
 * Answers a member's question about the project: the model reads the project through its tools, round after
 * round, until it answers. After the last round it answers with what it found, without more tools.
 */
export class AskProjectAssistant {
  constructor(
    private readonly model: LanguageModel,
    private readonly clock: Clock,
  ) {}

  async execute(question: ProjectQuestion): Promise<Either<AppError<ErrorCode>, ProjectAssistantAnswer>> {
    if (!this.model.available) return left(new AssistantUnavailableError());
    const conversation = ProjectConversation.of(question.messages);
    if (!conversation.ok) return conversation;

    const { tools } = question;
    const transcript: ChatMessage[] = projectAssistantPrompt(question.project, this.clock.now(), conversation.value);
    const consulted = new Set<string>();

    for (let round = 0; ; round++) {
      const lastRound = round === TOOL_ROUNDS;
      const turn = await this.model.converse(transcript, tools.catalog, lastRound ? 'none' : 'auto');
      if (!turn.ok) return turn;
      const { text, toolCalls } = turn.value;
      if (toolCalls.length === 0 || lastRound) return text ? right({ text, consulted: [...consulted] }) : left(new AssistantFailedError('empty answer'));

      transcript.push({ role: 'assistant', content: text, toolCalls });
      const results = await Promise.all(toolCalls.map((call, index) => (index < TOOLS_PER_ROUND ? this.run(tools, call, consulted) : NOT_RUN)));
      toolCalls.forEach((call, index) => transcript.push(toolResultMessage(call.id, results[index]?.content ?? NOT_RUN.content)));
    }
  }

  private run(tools: ProjectTools, call: ToolCall, consulted: Set<string>): Promise<ToolResult> {
    consulted.add(call.name);
    return tools.run(call);
  }
}
