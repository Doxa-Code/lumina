import { describe, expect, it } from 'vitest';
import { answered, asked, consultedLabel, messagesToSend, questionOf, QUESTION_MAX_LENGTH, withoutLastQuestion } from './assistant-conversation';

describe('the conversation with the project assistant', () => {
  it('takes a draft as a question without the spaces around it, and nothing when it is empty or too long', () => {
    expect(questionOf('  Which errors grew?  ')).toBe('Which errors grew?');
    expect(questionOf('   ')).toBeNull();
    expect(questionOf('a'.repeat(QUESTION_MAX_LENGTH))).toHaveLength(QUESTION_MAX_LENGTH);
    expect(questionOf('a'.repeat(QUESTION_MAX_LENGTH + 1))).toBeNull();
  });

  it('adds the question and then the answer with what it consulted', () => {
    const withQuestion = asked([], 'Which errors grew?');
    const withAnswer = answered(withQuestion, { text: 'Two.', consulted: ['errors_list'] });

    expect(withAnswer).toEqual([
      { role: 'user', content: 'Which errors grew?' },
      { role: 'assistant', content: 'Two.', consulted: ['errors_list'] },
    ]);
  });

  it('sends the server only the roles and the texts', () => {
    const conversation = answered(asked([], 'Hi'), { text: 'Hello', consulted: ['errors_list'] });

    expect(messagesToSend(asked(conversation, 'Errors?'))).toEqual([
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
      { role: 'user', content: 'Errors?' },
    ]);
  });

  it('takes back the question that was not answered, and only a question', () => {
    const conversation = answered(asked([], 'Hi'), { text: 'Hello', consulted: [] });

    expect(withoutLastQuestion(asked(conversation, 'Errors?'))).toEqual(conversation);
    expect(withoutLastQuestion(conversation)).toEqual(conversation);
  });

  it('names a consulted tool after its operation', () => {
    expect(consultedLabel('traces_slowestEndpoints')).toBe('traces.slowestEndpoints');
    expect(consultedLabel('errors_list')).toBe('errors.list');
  });
});
