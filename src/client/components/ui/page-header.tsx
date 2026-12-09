import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
  title: ReactNode;
  /** One line under the title: what the page is for, or the context (project, period). */
  description?: ReactNode;
  /** Small label above the title, such as the section the page belongs to. */
  eyebrow?: ReactNode;
  /** Buttons on the right; they move under the title on narrow screens. */
  actions?: ReactNode;
  className?: string;
}

/** The top of every page in the app: one h1, its description and the page actions, always in the same place. */
export function PageHeader({ title, description, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 border-b-2 border-border pb-5 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-primary">{eyebrow}</p>}
        <h1 className="break-words text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
