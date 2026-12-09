import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Loader2, MessageSquarePlus, Send, Sparkles } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { useProjectStore } from '../../stores/projectStore';
import { useAssistantConversationStore } from '../../stores/assistant-conversation-store';
import { PageHeader } from '../../components/ui/page-header';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Textarea } from '../../components/ui/textarea';
import { Notice } from '../../components/ui/notice';
import { EmptyState } from '../../components/ui/empty-state';
import { Markdown } from '../../components/ui/markdown';
import { PageLoading } from '../../components/ui/page-loading';
import { cn } from '../../lib/utils';
import { answered, asked, consultedLabel, type ConversationEntry, messagesToSend, QUESTION_MAX_LENGTH, questionOf, withoutLastQuestion } from './assistant-conversation';

/** Questions that show what the assistant can read, for a member who does not know where to start. */
const SUGGESTED_QUESTIONS = [
  'Which errors happened the most in the last 24 hours?',
  'Which endpoints are the slowest today?',
  'Did the latest deployment bring new errors?',
  'How healthy are my services right now?',
];

const EMPTY_CONVERSATION: ConversationEntry[] = [];

/** One message of the conversation: the member's question on the right, the assistant's answer on the left. */
function ConversationMessage({ entry }: { entry: ConversationEntry }) {
  if (entry.role === 'user') {
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words border-2 border-primary/40 bg-primary/10 px-4 py-2 text-sm">{entry.content}</p>
      </li>
    );
  }
  return (
    <li className="flex gap-3">
      <Sparkles className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-2">
        <Markdown text={entry.content} />
        {entry.consulted.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Consulted:{' '}
            {entry.consulted.map((tool, index) => (
              <span key={tool}>
                {index > 0 && ', '}
                <code className="font-mono">{consultedLabel(tool)}</code>
              </span>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}

/** What the header says, with the action to start over when there is a conversation. */
function AssistantHeader({ projectName, onStartOver }: { projectName: string | null; onStartOver?: () => void }) {
  return (
    <PageHeader
      title="Assistant"
      description={
        projectName
          ? `Ask about ${projectName}: errors, requests, logs, metrics, deployments and end users. Answers come from this project's data, with your access.`
          : 'Pick a project to ask about it.'
      }
      actions={
        <Button variant="outline" onClick={onStartOver} disabled={!onStartOver}>
          <MessageSquarePlus className="mr-2 h-4 w-4" aria-hidden="true" />
          New conversation
        </Button>
      }
    />
  );
}

const conversationOf = (projectId: string) => useAssistantConversationStore.getState().conversations[projectId] ?? EMPTY_CONVERSATION;

/** The conversation about one project: mounted again for another project, so nothing typed carries over. */
function ProjectAssistant({ projectId, projectName }: { projectId: string; projectName: string }) {
  const conversation = useAssistantConversationStore((state) => state.conversations[projectId]) ?? EMPTY_CONVERSATION;
  const { setConversation, clearConversation } = useAssistantConversationStore();
  const status = trpc.assistant.status.useQuery(undefined, { staleTime: Infinity });
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  // The answer lands in the conversation even when the member left the screen meanwhile.
  const ask = trpc.assistant.ask.useMutation({
    onSuccess: (answer) => setConversation(projectId, answered(conversationOf(projectId), answer)),
    // The question goes back to the composer, so nothing typed is lost.
    onError: (_error, variables) => {
      setConversation(projectId, withoutLastQuestion(conversationOf(projectId)));
      setDraft(variables.messages.at(-1)?.content ?? '');
      composer.current?.focus();
    },
  });

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conversation.length, ask.isPending]);

  const send = (text: string) => {
    const question = questionOf(text);
    if (!question || ask.isPending) return;
    const withQuestion = asked(conversation, question);
    setConversation(projectId, withQuestion);
    setDraft('');
    ask.mutate({ messages: messagesToSend(withQuestion) });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(draft);
    }
  };

  const startOver = () => {
    clearConversation(projectId);
    ask.reset();
    composer.current?.focus();
  };

  const canStartOver = conversation.length > 0 && !ask.isPending;
  const header = <AssistantHeader projectName={projectName} onStartOver={canStartOver ? startOver : undefined} />;

  if (status.isLoading) return <PageLoading />;
  if (status.error || !status.data?.available) {
    return (
      <div className="space-y-6">
        {header}
        {status.error ? (
          <Notice tone="error">{errorMessageOf(status.error)}</Notice>
        ) : (
          <Card>
            <EmptyState
              icon={Sparkles}
              title="The assistant is not set up on this server"
              description="It needs a language model: set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY and AZURE_OPENAI_MODEL and restart Tracklime."
            />
          </Card>
        )}
      </div>
    );
  }

  const tooLong = draft.trim().length > QUESTION_MAX_LENGTH;

  return (
    <div className="space-y-6">
      {header}

      <Card>
        <CardContent className="p-4 sm:p-6">
          {conversation.length === 0 && !ask.isPending ? (
            <EmptyState
              icon={Sparkles}
              title={`What do you want to know about ${projectName}?`}
              description="The assistant reads the project with the same queries as the screens and never changes anything. It can be wrong: check the facts it quotes."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTED_QUESTIONS.map((question) => (
                    <Button key={question} variant="outline" size="sm" className="h-auto whitespace-normal py-2 normal-case tracking-normal" onClick={() => send(question)}>
                      {question}
                    </Button>
                  ))}
                </div>
              }
            />
          ) : (
            <ol className="space-y-5" aria-label="Conversation" aria-live="polite">
              {conversation.map((entry, index) => (
                <ConversationMessage key={index} entry={entry} />
              ))}
              {ask.isPending && (
                <li className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                  Reading the project…
                </li>
              )}
            </ol>
          )}
          <div ref={end} />
        </CardContent>
      </Card>

      {ask.error && <Notice tone="error">{errorMessageOf(ask.error)}</Notice>}

      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <div className="flex items-end gap-2">
          <Textarea
            ref={composer}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask about this project… (Enter sends, Shift+Enter breaks the line)"
            aria-label="Question"
            aria-invalid={tooLong}
            className="min-h-12 resize-y"
            rows={1}
            disabled={ask.isPending}
          />
          <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={ask.isPending || !questionOf(draft)} aria-label="Send question">
            {ask.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </div>
        <p className={cn('text-right text-xs', tooLong ? 'text-destructive' : 'text-muted-foreground')}>
          {draft.trim().length.toLocaleString()} / {QUESTION_MAX_LENGTH.toLocaleString()}
        </p>
      </form>
    </div>
  );
}

/**
 * Questions about the current project, in the member's words. The assistant reads the project's data with the
 * member's own access and answers in Markdown, saying what it consulted. The conversation stays in this tab.
 */
export function AssistantPage() {
  const { currentProject } = useProjectStore();
  if (!currentProject) {
    return (
      <div className="space-y-6">
        <AssistantHeader projectName={null} />
      </div>
    );
  }
  return <ProjectAssistant key={currentProject.id} projectId={currentProject.id} projectName={currentProject.name} />;
}
