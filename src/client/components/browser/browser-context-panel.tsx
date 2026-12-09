import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Monitor } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { browserSessionPath, endUserPath } from '../../lib/app-paths';
import { Button } from '../ui/button';
import { Notice } from '../ui/notice';
import { browserContextOf } from './browser-context';

interface BrowserContextPanelProps {
  span: { attributes?: unknown; events?: unknown; serviceVersion?: string | null };
}

/** Who hit the span in the browser, what they did before, and the stack of the error in the original source. */
export function BrowserContextPanel({ span }: BrowserContextPanelProps) {
  const context = browserContextOf(span);
  const [showOriginal, setShowOriginal] = useState(false);
  const symbolicated = trpc.browser.symbolicate.useQuery(
    { release: context?.release ?? '', stack: context?.stack ?? '' },
    { enabled: showOriginal && !!context?.stack && !!context.release },
  );
  if (!context) return null;

  return (
    <section className="space-y-3 rounded-lg border bg-background p-4" aria-label="Browser">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Monitor className="h-4 w-4" aria-hidden="true" />
        Browser
      </h3>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {context.sessionId && (
          <Link className="text-primary hover:underline" to={browserSessionPath(context.sessionId)}>
            Open the session (timeline and recording)
          </Link>
        )}
        {context.endUser && (
          <Link className="text-primary hover:underline" to={endUserPath(context.endUser)}>
            End user {context.endUser}
          </Link>
        )}
      </div>

      {context.breadcrumbs.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">Before the error</p>
          <ol className="space-y-0.5 font-mono text-xs">
            {context.breadcrumbs.map((breadcrumb, index) => (
              <li key={index}>
                <span className="text-muted-foreground">{new Date(breadcrumb.at).toLocaleTimeString()} {breadcrumb.category}</span> {breadcrumb.message}
              </li>
            ))}
          </ol>
        </div>
      )}

      {context.stack && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase text-muted-foreground">Stack trace</p>
            {context.release ? (
              <Button variant="outline" size="sm" onClick={() => setShowOriginal(!showOriginal)}>
                {showOriginal ? 'Show minified' : 'Show original source'}
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Set serviceVersion in the SDK to read it as source.</span>
            )}
          </div>
          {symbolicated.error && <Notice tone="error">{errorMessageOf(symbolicated.error)}</Notice>}
          {showOriginal && symbolicated.data ? (
            <>
              {symbolicated.data.symbolicatedCount === 0 && (
                <p className="text-xs text-muted-foreground">No source map of release {context.release} matches these files. Upload them from CI (POST /v1/sourcemaps).</p>
              )}
              <ol className="space-y-0.5 overflow-x-auto font-mono text-xs">
                {symbolicated.data.frames.map((frame, index) => {
                  const shown = frame.original ?? frame.minified;
                  return (
                    <li key={index} className={frame.original ? '' : 'text-muted-foreground'}>
                      at {shown.functionName ?? '<anonymous>'} ({shown.fileUrl}:{shown.line}:{shown.column})
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs text-muted-foreground">{context.stack}</pre>
          )}
        </div>
      )}
    </section>
  );
}
