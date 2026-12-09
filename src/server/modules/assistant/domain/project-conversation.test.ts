import { describe, expect, it } from 'vitest';
import { ProjectConversation } from './project-conversation';

const question = (content: string) => ({ role: 'user' as const, content });
const answer = (content: string) => ({ role: 'assistant' as const, content });

describe('ProjectConversation', () => {
  it('ends with the question of the member, without spaces around it', () => {
    const conversation = ProjectConversation.of([question('Which errors grew today?'), answer('Two.'), question('  And yesterday?  ')]);

    expect(conversation.ok && conversation.value.question).toBe('And yesterday?');
    expect(conversation.ok && conversation.value.messages).toEqual([question('Which errors grew today?'), answer('Two.'), question('And yesterday?')]);
  });

  it('refuses a conversation without a question at the end', () => {
    for (const messages of [[], [question('Hi'), answer('Hello')], [question('   ')]]) {
      const conversation = ProjectConversation.of(messages);
      expect(!conversation.ok && conversation.error).toMatchObject({ kind: 'VALIDATION', code: 'ASSISTANT_QUESTION_INVALID' });
    }
  });

  it('refuses a question longer than 2000 characters', () => {
    const conversation = ProjectConversation.of([question('a'.repeat(2001))]);

    expect(!conversation.ok && conversation.error).toMatchObject({ code: 'ASSISTANT_QUESTION_INVALID', params: { maxLength: 2000 } });
  });

  it('keeps only the latest 20 messages, starting at a question, and cuts long earlier answers', () => {
    const earlier = Array.from({ length: 30 }, (_, index) => (index % 2 === 0 ? question(`q${index}`) : answer('x'.repeat(5000))));
    const conversation = ProjectConversation.of([...earlier, question('last')]);
    const messages = conversation.ok ? conversation.value.messages : [];

    expect(messages).toHaveLength(19);
    expect(messages[0]).toEqual(question('q12'));
    expect(messages.at(-1)).toEqual(question('last'));
    expect(messages[1]?.content).toBe(`${'x'.repeat(4000)}...`);
  });
});
