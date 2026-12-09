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

/** A small bar chart without axes: one bar per value, zero drawn as a dot on the baseline. */
export function BarSparkline({ values, height = 40, barWidth = 4, gap = 3, barClassName = 'bg-destructive', label, className }: BarSparklineProps) {
  const heights = barHeights(values, height, Math.min(barWidth, 4));
  return (
    <div role="img" aria-label={label} className={cn('flex items-end', className)} style={{ height, gap }}>
      {heights.map((barHeight, index) => (
        <span
          key={index}
          className={cn('shrink-0', barClassName, values[index] === 0 && 'opacity-60')}
          style={{ width: barWidth, height: barHeight }}
        />
      ))}
    </div>
  );
}
