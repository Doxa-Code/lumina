import { BusinessRuleError, ExternalServiceError } from '../../../../../shared/app-error.js';

export class AssistantUnavailableError extends BusinessRuleError<'ASSISTANT_UNAVAILABLE'> {
  constructor() {
    super('ASSISTANT_UNAVAILABLE', 'No language model is configured (AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_MODEL).');
  }
}

export class AssistantFailedError extends ExternalServiceError<'ASSISTANT_FAILED'> {
  constructor(reason: string) {
    super('ASSISTANT_FAILED', `The language model failed: ${reason}`, { reason });
  }
}
