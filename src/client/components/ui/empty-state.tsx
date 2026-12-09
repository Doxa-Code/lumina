import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** `success` when "nothing here" is good news (no errors), so the icon says so. */
  tone?: 'neutral' | 'success';
  className?: string;
}

/** What a list or panel shows when it has nothing yet: why, and what to do next. */
export function EmptyState({ icon: Icon, title, description, action, tone = 'neutral', className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      {Icon && (
        <Icon className={cn('mb-1 h-8 w-8', tone === 'success' ? 'text-success' : 'text-muted-foreground')} aria-hidden />
      )}
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
