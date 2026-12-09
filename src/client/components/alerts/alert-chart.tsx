import { format } from 'date-fns';
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AlertThreshold } from '../../../shared/alert-definition';
import { axisEndOf, type ChartRow } from './alert-draft';

/**
 * Series colors in a fixed order, validated for colorblind separation on the dark surface; red is left out because
 * the breach zone of the threshold uses it. The server draws at most this many groups.
 */
export const SERIES_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'] as const;
const BREACH_COLOR = '#eb6263';

/** The color of a group follows its place in the table, so the legend, the lines and the table rows agree. */
export const seriesColorOf = (index: number) => SERIES_COLORS[index % SERIES_COLORS.length];

interface AlertChartProps {
  title: string;
  rows: readonly ChartRow[];
  groups: readonly string[];
  threshold: AlertThreshold;
  from: Date;
  to: Date;
}

const breachesAbove = (threshold: AlertThreshold) => threshold.operator === '>' || threshold.operator === '>=';
const breachesBelow = (threshold: AlertThreshold) => threshold.operator === '<' || threshold.operator === '<=';

/** The calculation of each group over the window, with the zone past the threshold shaded. */
export function AlertChart({ title, rows, groups, threshold, from, to }: AlertChartProps) {
  const largest = Math.max(threshold.value, ...rows.flatMap((row) => groups.map((group) => row[group] ?? 0)));
  const smallest = Math.min(threshold.value, 0, ...rows.flatMap((row) => groups.map((group) => row[group] ?? 0)));
  const bottom = smallest < 0 ? -axisEndOf(smallest) : 0;
  const top = largest > 0 || bottom === 0 ? axisEndOf(largest) : 0;

  return (
    <div className="border-2 border-border bg-card p-4">
      <h2 className="mb-4 font-mono text-sm">{title}</h2>
      {rows.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">No events matched the query in this window.</p>
      ) : (
        <div className="h-72" role="img" aria-label={`${title} per group over the window; the table below lists the values`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={[...rows]} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.5} vertical={false} />
              <XAxis
                dataKey="time"
                type="number"
                scale="time"
                domain={[from.getTime(), to.getTime()]}
                tickFormatter={(time: number) => format(time, 'HH:mm')}
                stroke="hsl(var(--muted-foreground))"
                tick={{ fontSize: 11 }}
              />
              <YAxis domain={[bottom, top]} stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} width={48} allowDecimals />
              {breachesAbove(threshold) && <ReferenceArea y1={threshold.value} y2={top} fill={BREACH_COLOR} fillOpacity={0.08} ifOverflow="extendDomain" />}
              {breachesBelow(threshold) && <ReferenceArea y1={bottom} y2={threshold.value} fill={BREACH_COLOR} fillOpacity={0.08} ifOverflow="extendDomain" />}
              <ReferenceLine y={threshold.value} stroke={BREACH_COLOR} strokeWidth={2} strokeDasharray="4 4" label={{ value: `${threshold.operator} ${threshold.value}`, fill: BREACH_COLOR, fontSize: 11, position: 'insideTopRight' }} />
              <Tooltip
                labelFormatter={(time: number) => format(time, 'HH:mm:ss')}
                contentStyle={{ background: 'hsl(var(--card))', border: '2px solid hsl(var(--border))', fontSize: 12 }}
                labelStyle={{ color: 'hsl(var(--foreground))' }}
                itemStyle={{ color: 'hsl(var(--foreground))' }}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: 'hsl(var(--foreground))' }} iconType="circle" />
              {groups.map((group, index) => (
                <Line key={group} dataKey={group} name={group} stroke={seriesColorOf(index)} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
