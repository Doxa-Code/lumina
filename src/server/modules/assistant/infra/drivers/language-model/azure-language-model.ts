import { type Either, left, right } from '../../../../../../shared/either.js';
import type { LanguageModelSettings } from '../../../../../kernel/infra/drivers/env/support-center-env.js';
import { AssistantFailedError, AssistantUnavailableError } from '../../../application/usecases/assistant-errors.js';
import type { LanguageModel } from '../../../application/usecases/assistant-ports.js';
import type { ChatMessage } from '../../../domain/assistant-prompt.js';

const TIMEOUT_MS = 60_000;
const MAX_COMPLETION_TOKENS = 1500;

interface ChatCompletion {
  choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }>;
}

/** Azure AI chat completions (the OpenAI v1 API), authenticated by the `api-key` header. */
export class AzureLanguageModel implements LanguageModel {
  readonly available = true;

  constructor(
    private readonly settings: LanguageModelSettings,
    private readonly request: typeof fetch = fetch,
  ) {}

  async complete(messages: readonly ChatMessage[]): Promise<Either<AssistantFailedError, string>> {
    try {
      const response = await this.request(`${this.settings.endpoint}/openai/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'api-key': this.settings.apiKey },
        body: JSON.stringify({ model: this.settings.model, messages, max_completion_tokens: MAX_COMPLETION_TOKENS }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return left(new AssistantFailedError(`HTTP ${response.status}`));
      }
      const completion = (await response.json()) as ChatCompletion;
      const message = completion.choices?.[0]?.message;
      const text = message?.content?.trim();
      if (text) return right(text);
      return left(new AssistantFailedError(message?.refusal ? 'refused' : 'empty answer'));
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
}
