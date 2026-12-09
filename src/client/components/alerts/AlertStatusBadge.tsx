import { CheckCircle, XCircle, BellOff, Clock } from 'lucide-react';
import { cn } from '../../lib/utils';

export type AlertState = 'ok' | 'firing' | 'silenced' | 'pending';

interface AlertStatusBadgeProps {
  state: AlertState;
  className?: string;
}

const STATE_CONFIG: Record<
  AlertState,
  {
    label: string;
    icon: typeof CheckCircle;
    bgClass: string;
    textClass: string;
    iconClass: string;
  }
> = {
  ok: {
    label: 'OK',
    icon: CheckCircle,
    bgClass: 'bg-success/10',
    textClass: 'text-success',
    iconClass: 'text-success',
  },
  firing: {
    label: 'FIRING',
    icon: XCircle,
    bgClass: 'bg-destructive/10',
    textClass: 'text-destructive',
    iconClass: 'text-destructive',
  },
  silenced: {
    label: 'SILENCED',
    icon: BellOff,
    bgClass: 'bg-gray-500/10',
    textClass: 'text-gray-500',
    iconClass: 'text-gray-500',
  },
  pending: {
    label: 'PENDING',
    icon: Clock,
    bgClass: 'bg-warning/10',
    textClass: 'text-warning',
    iconClass: 'text-warning',
  },
};

export function AlertStatusBadge({ state, className }: AlertStatusBadgeProps) {
  const config = STATE_CONFIG[state];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded font-medium',
        config.bgClass,
        config.textClass,
        className
      )}
    >
      <Icon className={cn('h-3 w-3', config.iconClass)} />
      {config.label}
    </span>
  );
}
