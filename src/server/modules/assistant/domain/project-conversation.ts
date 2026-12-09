import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

/** One turn of the conversation as the member sees it: their question or the assistant's answer. */
export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

export class AssistantQuestionInvalidError extends ValidationError<'ASSISTANT_QUESTION_INVALID'> {
  constructor(reason: string, params: Record<string, number> = {}) {
    super('ASSISTANT_QUESTION_INVALID', `The question to the assistant is invalid: ${reason}.`, params);
  }
}

const QUESTION_MAX_LENGTH = 2000;
const MESSAGES_KEPT = 20;
const EARLIER_MESSAGE_MAX_LENGTH = 4000;

const cut = (text: string) => (text.length > EARLIER_MESSAGE_MAX_LENGTH ? `${text.slice(0, EARLIER_MESSAGE_MAX_LENGTH)}...` : text);

/**
 * What a member asked the project assistant, ending with the question to answer now. The conversation lives on
 * the member's screen and comes whole with each question: only its latest messages are read, starting at a
 * question, so a long conversation does not grow without end.
 */
export class ProjectConversation {
  private constructor(readonly messages: readonly ConversationMessage[]) {}

  static of(messages: readonly ConversationMessage[]): Either<AssistantQuestionInvalidError, ProjectConversation> {
    const last = messages.at(-1);
    const question = last?.role === 'user' ? last.content.trim() : '';
    if (!question) return left(new AssistantQuestionInvalidError('the conversation must end with a question'));
    if (question.length > QUESTION_MAX_LENGTH) {
      return left(new AssistantQuestionInvalidError(`a question has at most ${QUESTION_MAX_LENGTH} characters`, { maxLength: QUESTION_MAX_LENGTH }));
    }

    const earlier = messages.slice(-MESSAGES_KEPT, -1).map((message) => ({ role: message.role, content: cut(message.content) }));
    const firstQuestion = earlier.findIndex((message) => message.role === 'user');
    const kept = firstQuestion === -1 ? [] : earlier.slice(firstQuestion);
    return right(new ProjectConversation([...kept, { role: 'user', content: question }]));
  }

  get question(): string {
    return this.messages.at(-1)?.content ?? '';
  }
}
