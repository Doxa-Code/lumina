import { Sparkles } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { errorMessageOf, type ServerError } from '../../lib/error-messages';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Notice } from '../ui/notice';
import { Markdown } from '../ui/markdown';

interface AssistantPanelProps {
  /** What the assistant does here, in one sentence. */
  description: string;
  actionLabel: string;
  onAsk: () => void;
  pending: boolean;
  answer: string | undefined;
  error: ServerError | null;
}

/**
 * The support assistant, shown only when the server has a language model. It reads the telemetry on the
 * screen and writes in words a support agent can use; it can be wrong, so the facts stay next to it.
 */
export function AssistantPanel({ description, actionLabel, onAsk, pending, answer, error }: AssistantPanelProps) {
  const status = trpc.assistant.status.useQuery(undefined, { staleTime: Infinity });
  if (!status.data?.available) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Assistant
          </CardTitle>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Button size="sm" variant="outline" onClick={onAsk} disabled={pending}>
          {pending ? 'Thinking…' : answer ? 'Ask again' : actionLabel}
        </Button>
      </CardHeader>
      {(answer || error) && (
        <CardContent className="space-y-3">
          {error && <Notice tone="error">{errorMessageOf(error)}</Notice>}
          {answer && (
            <>
              <Markdown text={answer} />
              <p className="text-xs text-muted-foreground">Written by a language model from the telemetry above. Check the facts before telling the customer.</p>
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
}
