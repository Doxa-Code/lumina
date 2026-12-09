import * as React from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Shows a dash: some, not all, of what the box stands for is checked. */
  indeterminate?: boolean;
}

/**
 * A square checkbox in the brutalist style: checked, the primary color fills it and a mark sits inside.
 * The className goes on the box, so layout classes (margins, alignment) apply to it as a whole.
 */
const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(({ className, indeterminate = false, ...props }, forwardedRef) => {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(forwardedRef, () => ref.current as HTMLInputElement);
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  const Mark = indeterminate ? Minus : Check;

  return (
    <span className={cn('relative inline-flex h-4 w-4 shrink-0', className)}>
      <input
        ref={ref}
        type="checkbox"
        className={cn(
          'peer absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none border-2 border-input bg-background transition-colors',
          'hover:border-primary checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
          'disabled:cursor-not-allowed disabled:opacity-50',
        )}
        {...props}
      />
      <Mark
        aria-hidden="true"
        strokeWidth={4}
        className={cn(
          'pointer-events-none absolute inset-0 m-auto hidden h-3 w-3 text-primary-foreground peer-disabled:opacity-50',
          indeterminate ? 'peer-indeterminate:block' : 'peer-checked:block',
        )}
      />
    </span>
  );
});
Checkbox.displayName = 'Checkbox';

export { Checkbox };
