import { type Either, left, right } from '../../../../../../shared/either.js';
import type { LanguageModelSettings } from '../../../../../kernel/infra/drivers/env/support-center-env.js';
import { AssistantFailedError, AssistantUnavailableError } from '../../../application/usecases/assistant-errors.js';
import type { AssistantTool, LanguageModel, ModelTurn, ToolChoice } from '../../../application/usecases/assistant-ports.js';
import type { ChatMessage } from '../../../domain/assistant-prompt.js';

const TIMEOUT_MS = 60_000;
const MAX_COMPLETION_TOKENS = 1500;
/** A turn that may plan tool calls over many results reasons longer than a one-shot explanation. */
const CONVERSE_MAX_COMPLETION_TOKENS = 4000;

interface WireToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

interface ChatCompletion {
  choices?: Array<{ message?: { content?: string | null; refusal?: string | null; tool_calls?: WireToolCall[] | null } }>;
}

type CompletionMessage = NonNullable<NonNullable<ChatCompletion['choices']>[number]['message']>;

/** A message as the chat completions API takes it. */
function toWire(message: ChatMessage): Record<string, unknown> {
  if (message.role === 'tool') return { role: 'tool', tool_call_id: message.toolCallId, content: message.content };
  if (message.role === 'assistant' && message.toolCalls?.length) {
    return {
      role: 'assistant',
      content: message.content || null,
      tool_calls: message.toolCalls.map((call) => ({ id: call.id, type: 'function', function: { name: call.name, arguments: call.arguments } })),
    };
  }
  return { role: message.role, content: message.content };
}

/** Azure AI chat completions (the OpenAI v1 API), authenticated by the `api-key` header. */
export class AzureLanguageModel implements LanguageModel {
  readonly available = true;

  constructor(
    private readonly settings: LanguageModelSettings,
    private readonly request: typeof fetch = fetch,
  ) {}

  async complete(messages: readonly ChatMessage[]): Promise<Either<AssistantFailedError, string>> {
    const message = await this.post({ messages: messages.map(toWire), max_completion_tokens: MAX_COMPLETION_TOKENS });
    if (!message.ok) return message;
    const text = message.value.content?.trim();
    return text ? right(text) : left(new AssistantFailedError(message.value.refusal ? 'refused' : 'empty answer'));
  }

  async converse(messages: readonly ChatMessage[], tools: readonly AssistantTool[], toolChoice: ToolChoice = 'auto'): Promise<Either<AssistantFailedError, ModelTurn>> {
    const offered = tools.length
      ? { tools: tools.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.parameters } })), tool_choice: toolChoice }
      : {};
    const message = await this.post({ messages: messages.map(toWire), max_completion_tokens: CONVERSE_MAX_COMPLETION_TOKENS, ...offered });
    if (!message.ok) return message;
    const text = message.value.content?.trim() ?? '';
    const toolCalls = (message.value.tool_calls ?? []).map((call) => ({ id: call.id, name: call.function.name, arguments: call.function.arguments }));
    if (!text && toolCalls.length === 0) return left(new AssistantFailedError(message.value.refusal ? 'refused' : 'empty answer'));
    return right({ text, toolCalls });
  }

  private async post(body: Record<string, unknown>): Promise<Either<AssistantFailedError, CompletionMessage>> {
    try {
      const response = await this.request(`${this.settings.endpoint}/openai/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'api-key': this.settings.apiKey },
        body: JSON.stringify({ model: this.settings.model, ...body }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return left(new AssistantFailedError(`HTTP ${response.status}`));
      }
      const completion = (await response.json()) as ChatCompletion;
      return right(completion.choices?.[0]?.message ?? {});
    } catch (cause) {
      const timedOut = cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
      return left(new AssistantFailedError(timedOut ? `timed out after ${TIMEOUT_MS} ms` : cause instanceof Error ? cause.message : String(cause)));
    }
  }
}

/** No model configured: the screens hide the assistant and the procedures answer it is unavailable. */
export class UnavailableLanguageModel implements LanguageModel {
  readonly available = false;

  async complete(): Promise<Either<AssistantUnavailableError, string>> {
    return left(new AssistantUnavailableError());
  }

  async converse(): Promise<Either<AssistantUnavailableError, ModelTurn>> {
    return left(new AssistantUnavailableError());
  }
}
