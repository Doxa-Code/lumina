import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { HealthTone } from '../../lib/service-health';
import { HEALTH_TONE_FILL, HEALTH_TONE_TEXT } from './health-tone';

interface StatTileProps {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  /** Context for the number: what it covers or how it was computed. */
  hint?: ReactNode;
  /** Colors the value and the bar on top when the number says something about health. */
  tone?: HealthTone;
  loading?: boolean;
}

/** One key number of a page (a KPI): the label, the value in large type and a line of context. */
export function StatTile({ label, value, icon: Icon, hint, tone, loading }: StatTileProps) {
  return (
    <div className="relative flex min-h-32 flex-col justify-between gap-4 border-2 border-border bg-card p-5">
      <span className={cn('absolute inset-x-0 top-0 h-1', tone ? HEALTH_TONE_FILL[tone] : 'bg-transparent')} aria-hidden />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</p>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
      </div>
      <div className="space-y-1">
        {loading ? (
          <div className="h-9 w-24 animate-pulse bg-muted motion-reduce:animate-none" />
        ) : (
          <div className={cn('text-3xl font-bold tabular-nums leading-none', tone && HEALTH_TONE_TEXT[tone])}>{value}</div>
        )}
        {hint && !loading && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
