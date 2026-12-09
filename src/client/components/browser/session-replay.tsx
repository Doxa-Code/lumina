import { useEffect, useRef, useState } from 'react';
import { Video } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Notice } from '../ui/notice';

/** The recording of a browser session, replayed as the end user saw it (inputs masked by the SDK). */
export function SessionReplay({ sessionId }: { sessionId: string }) {
  const recording = trpc.browser.recording.useQuery({ sessionId }, { enabled: sessionId !== '' });
  const target = useRef<HTMLDivElement>(null);
  const [playerFailed, setPlayerFailed] = useState(false);
  const events = recording.data?.events;

  useEffect(() => {
    const element = target.current;
    // The player needs a full snapshot and something after it.
    if (!element || !events || events.length < 2) return;
    let destroy: (() => void) | null = null;
    let cancelled = false;
    import('./session-replay-player')
      .then(({ RrwebPlayer }) => {
        if (cancelled) return;
        element.innerHTML = '';
        const player = new RrwebPlayer({
          target: element,
          props: { events: events as never, width: Math.min(element.clientWidth || 960, 1200), height: 540, autoPlay: false, skipInactive: true },
        });
        destroy = () => {
          player.pause();
          player.getReplayer().destroy();
          element.innerHTML = '';
        };
      })
      .catch(() => setPlayerFailed(true));
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [events]);

  if (recording.isLoading) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Video className="h-4 w-4" aria-hidden="true" />
          Recording
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {recording.error && <Notice tone="error">{errorMessageOf(recording.error)}</Notice>}
        {playerFailed && <Notice tone="error">The player could not load. Reload the page.</Notice>}
        {!recording.error && (!events || events.length < 2) ? (
          <p className="text-sm text-muted-foreground">
            This session was not recorded. Turn recording on with <code className="font-mono">recordSessions: true</code> in Tracklime.init.
          </p>
        ) : (
          <>
            {recording.data?.truncated && <p className="text-xs text-muted-foreground">Showing the first hour of the recording.</p>}
            <div ref={target} className="overflow-hidden rounded-md border bg-white" />
          </>
        )}
      </CardContent>
    </Card>
  );
}
