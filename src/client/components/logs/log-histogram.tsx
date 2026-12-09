import { useMemo } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface HistogramBucketView {
  start: Date | string;
  total: number;
  errors: number;
  warnings: number;
}

interface LogHistogramProps {
  buckets: readonly HistogramBucketView[];
  bucketSeconds: number;
  /** Zooms the search into the period of one bar. */
  onSelectBucket: (start: string) => void;
}

const timeLabel = (start: Date, bucketSeconds: number) =>
  bucketSeconds >= 24 * 60 * 60
    ? start.toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' })
    : start.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

/** How many logs of the search fall in each interval, errors and warnings stacked on top. Click a bar to zoom in. */
export function LogHistogram({ buckets, bucketSeconds, onSelectBucket }: LogHistogramProps) {
  const data = useMemo(
    () =>
      buckets.map((bucket) => {
        const start = new Date(bucket.start);
        return {
          start: start.toISOString(),
          time: timeLabel(start, bucketSeconds),
          errors: bucket.errors,
          warnings: bucket.warnings,
          other: bucket.total - bucket.errors - bucket.warnings,
        };
      }),
    [buckets, bucketSeconds],
  );

  return (
    <div className="h-32 w-full" aria-label="Logs over time (UTC)">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          barCategoryGap={1}
          onClick={(state) => {
            const start = (state?.activePayload?.[0]?.payload as { start?: string } | undefined)?.start;
            if (start) onSelectBucket(start);
          }}
          className="cursor-pointer"
        >
          <XAxis dataKey="time" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={40} />
          <YAxis hide allowDecimals={false} />
          <Tooltip
            cursor={{ fill: 'hsl(var(--muted))' }}
            contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', fontSize: '12px' }}
            labelStyle={{ color: 'hsl(var(--foreground))' }}
            labelFormatter={(label) => `${label} UTC`}
          />
          <Bar dataKey="other" name="Logs" stackId="logs" fill="hsl(var(--primary))" />
          <Bar dataKey="warnings" name="Warnings" stackId="logs" fill="#eab308" />
          <Bar dataKey="errors" name="Errors" stackId="logs" fill="#ef4444" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
