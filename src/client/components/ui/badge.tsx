import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 border-2 px-2 py-0.5 text-xs', {
  variants: {
    tone: {
      neutral: 'border-border bg-muted text-foreground',
      danger: 'border-destructive/40 bg-destructive/10 text-destructive',
      success: 'border-success/40 bg-success/10 text-success',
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
