import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../lib/utils';

export interface TabItem<V extends string> {
  value: V;
  label: string;
  /** Shown in a badge next to the label. */
  count?: number;
}

interface TabsProps<V extends string> {
  items: ReadonlyArray<TabItem<V>>;
  value: V;
  onValueChange: (value: V) => void;
  className?: string;
  'aria-label'?: string;
}

/** A row of tabs underlined in the primary color, each with an optional count. Only the list: the page shows the content. */
export function Tabs<V extends string>({ items, value, onValueChange, className, ...props }: TabsProps<V>) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={(next) => onValueChange(next as V)}>
      <TabsPrimitive.List aria-label={props['aria-label']} className={cn('flex flex-wrap gap-x-6 gap-y-2 border-b-2 border-border sm:gap-x-8', className)}>
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            className={cn(
              'group -mb-[2px] flex shrink-0 items-center gap-3 border-b-[3px] border-transparent pb-3 text-base font-bold sm:text-lg text-muted-foreground transition-colors',
              'hover:text-foreground focus-visible:outline-none focus-visible:text-foreground',
              'data-[state=active]:border-primary data-[state=active]:text-primary',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="min-w-[2rem] bg-secondary px-2 py-0.5 text-center font-mono text-xs text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary">
                {item.count}
              </span>
            )}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
