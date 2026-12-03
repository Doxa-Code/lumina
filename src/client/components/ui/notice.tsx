import * as React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

const TONES = {
  error: { role: 'alert', Icon: XCircle, border: 'border-destructive', icon: 'text-destructive' },
  success: { role: 'status', Icon: CheckCircle2, border: 'border-success', icon: 'text-success' },
} as const;

interface NoticeProps {
  tone: keyof typeof TONES;
  children: React.ReactNode;
}

/** A message that stays on the page, next to what it is about. For something that happened and goes away, use a toast. */
export function Notice({ tone, children }: NoticeProps) {
  const { role, Icon, border, icon } = TONES[tone];

  return (
    <div role={role} className={cn('flex items-start gap-2 border-2 bg-background px-4 py-3 text-sm', border)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', icon)} aria-hidden="true" />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}
