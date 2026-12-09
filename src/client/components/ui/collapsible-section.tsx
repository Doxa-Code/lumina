import * as React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CollapsibleSectionProps {
  title: React.ReactNode;
  /** Shown at the right of the title, e.g. an "add" button. */
  action?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

/** A titled part of a panel that opens and closes, as the sections of a settings panel. */
export function CollapsibleSection({ title, action, defaultOpen = true, children, className }: CollapsibleSectionProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const contentId = React.useId();
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <section className={cn('border-b-2 border-border', className)}>
      <div className="flex items-center gap-2 px-4">
        <button
          type="button"
          className="flex h-12 flex-1 items-center gap-3 text-left text-sm font-bold uppercase tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((current) => !current)}
        >
          <Chevron className="h-4 w-4 shrink-0" aria-hidden />
          {title}
        </button>
        {action}
      </div>
      {open && (
        <div id={contentId} className="space-y-3 px-4 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}
