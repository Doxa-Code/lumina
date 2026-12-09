import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/** A list of rows that each open something, flush with the card around it (use `CardContent className="p-0"`). */
export function LinkList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="divide-y-2 divide-border" aria-label={label}>
      {children}
    </ul>
  );
}

interface LinkListItemProps {
  to: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Something before the title, such as a status dot. */
  leading?: ReactNode;
  /** The number of the row, on the right. */
  value?: ReactNode;
  /** A smaller line under the value. */
  detail?: ReactNode;
  /** 0 to 1: how this row compares with the largest one, drawn as a bar along the bottom. */
  share?: number;
  /** Color of the share bar. */
  shareClassName?: string;
}

export function LinkListItem({ to, title, subtitle, leading, value, detail, share, shareClassName }: LinkListItemProps) {
  return (
    <li>
      <Link
        to={to}
        className="group relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60"
      >
        {leading}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{title}</div>
          {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
        </div>
        {(value || detail) && (
          <div className="shrink-0 text-right">
            {value && <div className="text-sm font-semibold tabular-nums">{value}</div>}
            {detail && <div className="text-xs tabular-nums text-muted-foreground">{detail}</div>}
          </div>
        )}
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
          aria-hidden
        />
        {share !== undefined && (
          <span
            className={cn('absolute bottom-0 left-0 h-0.5', shareClassName ?? 'bg-primary/60')}
            style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }}
            aria-hidden
          />
        )}
      </Link>
    </li>
  );
}

/** Placeholder rows while a list loads. */
export function LinkListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y-2 divide-border" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3">
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/5 animate-pulse bg-muted motion-reduce:animate-none" />
            <div className="h-3 w-1/4 animate-pulse bg-muted motion-reduce:animate-none" />
          </div>
          <div className="h-4 w-14 animate-pulse bg-muted motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}
