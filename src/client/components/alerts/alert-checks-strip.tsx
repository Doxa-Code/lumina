import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { checkLabelOf } from './alert-draft';

export interface CheckSummary {
  checkedAt: Date;
  triggered: boolean;
  value: number | null;
}

interface AlertChecksStripProps {
  /** Newest first, as the server gives them. */
  checks: readonly CheckSummary[];
  now: Date;
}

/** The latest checks of the alert, newest at the left: red when it triggered, green when it passed. */
export function AlertChecksStrip({ checks, now }: AlertChecksStripProps) {
  return (
    <div className="border-2 border-border bg-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide">Last {checks.length || ''} checks</h2>
        <div className="flex items-center gap-4 font-mono text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <XCircle className="h-3.5 w-3.5 text-red-400" aria-hidden /> triggered
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-green-400" aria-hidden /> passed
          </span>
        </div>
      </div>
      {checks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Not checked yet: the first check runs within a minute of saving.</p>
      ) : (
        <ol className="grid gap-3" style={{ gridTemplateColumns: `repeat(${checks.length}, minmax(0, 1fr))` }}>
          {checks.map((check) => {
            const Icon = check.triggered ? XCircle : CheckCircle2;
            const result = check.triggered ? 'triggered' : 'passed';
            return (
              <li key={check.checkedAt.toISOString()} className="space-y-2 text-center" title={`${result} at ${check.checkedAt.toLocaleString()}, value ${check.value ?? 'none'}`}>
                <div className={cn('h-2 border', check.triggered ? 'border-red-400 bg-red-500/30' : 'border-green-400 bg-green-500/30')} />
                <div className="flex items-center justify-center gap-1 font-mono text-xs text-muted-foreground">
                  <Icon className={cn('h-3 w-3', check.triggered ? 'text-red-400' : 'text-green-400')} aria-label={result} />
                  {checkLabelOf(check.checkedAt, now)}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
