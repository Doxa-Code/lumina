import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 border-2 px-2 py-0.5 text-xs font-mono', {
  variants: {
    tone: {
      neutral: 'border-border bg-muted text-foreground',
      danger: 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400',
      success: 'border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400',
      warning: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
      info: 'border-primary/40 bg-primary/10 text-primary',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

/** A short label: a status, a count, an applied filter. */
export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
