/** One message on the screen: the member's question, or the assistant's answer with the tools it consulted. */
export type ConversationEntry = { role: 'user'; content: string } | { role: 'assistant'; content: string; consulted: string[] };

/** The server refuses longer questions (ASSISTANT_QUESTION_INVALID). */
export const QUESTION_MAX_LENGTH = 2000;

/** The draft as a question to send, or null when there is nothing to send. */
export function questionOf(draft: string): string | null {
  const question = draft.trim();
  return question && question.length <= QUESTION_MAX_LENGTH ? question : null;
}

export const asked = (conversation: readonly ConversationEntry[], question: string): ConversationEntry[] => [...conversation, { role: 'user', content: question }];

export const answered = (conversation: readonly ConversationEntry[], answer: { text: string; consulted: string[] }): ConversationEntry[] => [
  ...conversation,
  { role: 'assistant', content: answer.text, consulted: answer.consulted },
];

/** The conversation before its last question, when that question got no answer. */
export const withoutLastQuestion = (conversation: readonly ConversationEntry[]): ConversationEntry[] =>
  conversation.at(-1)?.role === 'user' ? conversation.slice(0, -1) : [...conversation];

/** The conversation as `assistant.ask` takes it. */
export const messagesToSend = (conversation: readonly ConversationEntry[]) => conversation.map(({ role, content }) => ({ role, content }));

/** `traces_slowestEndpoints` → `traces.slowestEndpoints`, the operation the tool runs. */
export const consultedLabel = (tool: string) => tool.replace('_', '.');
