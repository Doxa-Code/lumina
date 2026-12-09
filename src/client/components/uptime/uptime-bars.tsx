import { cn } from '../../lib/utils';
import { formatUptime, uptimeTone } from './uptime-view';

const TONE_CLASS = { none: 'bg-muted', good: 'bg-success', warning: 'bg-warning', bad: 'bg-destructive' } as const;

interface UptimeBarsProps {
  days: ReadonlyArray<{ day: string; uptime: number | null }>;
  className?: string;
}

/** One bar per day, oldest on the left: the history a status page shows. */
export function UptimeBars({ days, className }: UptimeBarsProps) {
  return (
    <div className={cn('flex h-8 items-stretch gap-px', className)} role="img" aria-label={`Uptime of the last ${days.length} days`}>
      {days.map((day) => (
        <span key={day.day} title={`${day.day}: ${formatUptime(day.uptime)}`} className={cn('min-w-[2px] flex-1 rounded-[1px]', TONE_CLASS[uptimeTone(day.uptime)])} />
      ))}
    </div>
  );
}
