import { cn } from '../../lib/utils';
import { barHeights } from './bar-sparkline-scale';

interface BarSparklineProps {
  values: readonly number[];
  /** Height of the tallest bar, in pixels. */
  height?: number;
  barWidth?: number;
  gap?: number;
  /** Tailwind classes of the bars (their color). */
  barClassName?: string;
  /** Read by screen readers instead of the bars. */
  label: string;
  className?: string;
}

/** A small bar chart without axes: one bar per value, zero drawn as a dot on the baseline. Narrows to fit its container. */
export function BarSparkline({ values, height = 40, barWidth = 4, gap = 3, barClassName = 'bg-destructive', label, className }: BarSparklineProps) {
  const heights = barHeights(values, height, Math.min(barWidth, 4));
  return (
    <div role="img" aria-label={label} className={cn('flex max-w-full items-end', className)} style={{ height, gap }}>
      {heights.map((barHeight, index) => (
        <span
          key={index}
          className={cn(barClassName, values[index] === 0 && 'opacity-60')}
          // Bars keep their width when there is room and narrow together when there is not.
          style={{ flex: `0 1 ${barWidth}px`, minWidth: 1, height: barHeight }}
        />
      ))}
    </div>
  );
}
