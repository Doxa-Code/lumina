import { ArrowDown, ArrowUp, Bug, Minus } from 'lucide-react';
import { BarSparkline } from '../../components/ui/bar-sparkline';
import { Card } from '../../components/ui/card';
import type { RouterOutputs } from '../../lib/trpc';
import { cn } from '../../lib/utils';
import { changeOf } from './error-groups-text';

type ErrorsOverview = RouterOutputs['errors']['overview'];

const CHANGE_STYLE = {
  up: { icon: ArrowUp, className: 'bg-destructive/15 text-destructive' },
  down: { icon: ArrowDown, className: 'bg-success/15 text-success' },
  flat: { icon: Minus, className: 'bg-secondary text-muted-foreground' },
} as const;

/** The errors of the last 24 hours: how many, how they moved from the day before, and per hour. */
export function ErrorsSummaryCard({ overview }: { overview: ErrorsOverview | undefined }) {
  const change = changeOf(overview?.change ?? null);
  const style = change ? CHANGE_STYLE[change.direction] : null;

  return (
    <Card className="flex flex-col gap-8 p-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-4">
          <Bug className="h-10 w-10 shrink-0 text-muted-foreground" aria-hidden />
          <div>
            <h2 className="text-2xl font-bold">Errors</h2>
            <p className="text-muted-foreground">Total number of errors in the last 24 hours</p>
          </div>
        </div>

        <div className="mt-8 flex h-9 items-center">
          {!overview ? (
            <span className="h-9 w-20 animate-pulse bg-muted" />
          ) : change && style ? (
            <span
              className={cn('inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-lg font-bold', style.className)}
              title="Compared with the 24 hours before"
            >
              <style.icon className="h-5 w-5" aria-hidden />
              <span className="sr-only">{change.direction === 'up' ? 'Up' : change.direction === 'down' ? 'Down' : 'No change'}</span>
              {change.label}
            </span>
          ) : (
            <span className="font-mono text-sm text-muted-foreground">No errors in the 24 hours before</span>
          )}
        </div>

        <p className="mt-3 flex items-baseline gap-3">
          {overview ? (
            <span className="text-5xl font-bold tabular-nums">{overview.eventsLast24h.toLocaleString()}</span>
          ) : (
            <span className="inline-block h-12 w-24 animate-pulse bg-muted" />
          )}
          <span className="text-2xl text-muted-foreground">errs.</span>
        </p>
      </div>

      {overview ? (
        <BarSparkline
          values={overview.histogram}
          height={96}
          barWidth={10}
          gap={6}
          label={`Errors per hour in the last 24 hours: ${overview.histogram.join(', ')}`}
          className="w-full md:w-auto md:self-end"
        />
      ) : (
        <span className="h-24 w-full max-w-md animate-pulse bg-muted" />
      )}
    </Card>
  );
}
