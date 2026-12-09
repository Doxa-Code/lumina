import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ConversationEntry } from '../pages/assistant/assistant-conversation';

interface AssistantConversationState {
  /** The conversation of each project, by project id. */
  conversations: Record<string, ConversationEntry[]>;
  setConversation: (projectId: string, conversation: ConversationEntry[]) => void;
  clearConversation: (projectId: string) => void;
}

/**
 * The conversations with the project assistant: one per project, kept while the tab is open (session storage),
 * so following a link from an answer and coming back keeps it. The server keeps none.
 */
export const useAssistantConversationStore = create<AssistantConversationState>()(
  persist(
    (set) => ({
      conversations: {},
      setConversation: (projectId, conversation) => set((state) => ({ conversations: { ...state.conversations, [projectId]: conversation } })),
      clearConversation: (projectId) => set((state) => ({ conversations: { ...state.conversations, [projectId]: [] } })),
    }),
    { name: 'assistant-conversations', storage: createJSONStorage(() => sessionStorage) },
  ),
);
