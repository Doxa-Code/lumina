import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AlertQueryDefinition } from '../../../../shared/alert-definition';
import type { QueryChart } from '../../../../shared/dashboard-definition';
import { chartOf, groupNameOf } from '../../alerts/alert-draft';
import { seriesColorOf } from '../../alerts/alert-chart';
import { Button } from '../../ui/button';
import { drillDownOf, sliceOf } from '../drill-down';
import type { QueryWidgetData } from '../widget-content';

interface QueryWidgetProps {
  data: QueryWidgetData;
  query: AlertQueryDefinition;
  chart: QueryChart;
}

const DATASET_PAGES = { traces: 'traces', logs: 'logs', metrics: null } as const;
const axisTick = { fontSize: 10, fill: 'hsl(var(--muted-foreground))' };

/** The series of the query of the widget; a click on a point opens the traces or logs behind it. */
export function QueryWidget({ data, query, chart }: QueryWidgetProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const { rows } = useMemo(() => chartOf(data.points, data.groups), [data]);
  const times = useMemo(() => data.points.map((point) => point.time), [data]);
  const page = DATASET_PAGES[query.dataset];

  if (rows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">No events matched the query in this period.</p>
      </div>
    );
  }

  const choose = (state: { activeTooltipIndex?: number } | null) => {
    if (page && state?.activeTooltipIndex !== undefined) setSelected(state.activeTooltipIndex);
  };

  const common = {
    data: rows,
    margin: { top: 4, right: 8, bottom: 0, left: 0 },
    onClick: choose,
    className: page ? 'cursor-pointer' : undefined,
  };
  const axes = (
    <>
      <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.5} vertical={false} />
      <XAxis
        dataKey="time"
        type="number"
        scale="time"
        domain={[data.from.getTime(), data.to.getTime()]}
        tickFormatter={(time: number) => format(time, 'HH:mm')}
        tick={axisTick}
        tickLine={false}
      />
      <YAxis tick={axisTick} tickLine={false} width={44} allowDecimals />
      <Tooltip
        labelFormatter={(time: number) => format(time, 'MMM d, HH:mm')}
        contentStyle={{ background: 'hsl(var(--card))', border: '2px solid hsl(var(--border))', fontSize: 12 }}
        labelStyle={{ color: 'hsl(var(--foreground))' }}
        itemStyle={{ color: 'hsl(var(--foreground))' }}
      />
    </>
  );
  const names = data.groups.map(groupNameOf);

  return (
    <div className="relative h-full w-full" role="img" aria-label={`Series of ${names.join(', ')}${page ? `; select a point to open its ${page}` : ''}`}>
      <ResponsiveContainer width="100%" height="100%">
        {chart === 'bar' ? (
          <BarChart {...common}>
            {axes}
            {names.map((name, index) => (
              <Bar key={name} dataKey={name} stackId="groups" fill={seriesColorOf(index)} isAnimationActive={false} />
            ))}
          </BarChart>
        ) : chart === 'area' ? (
          <AreaChart {...common}>
            {axes}
            {names.map((name, index) => (
              <Area key={name} dataKey={name} type="monotone" stroke={seriesColorOf(index)} fill={seriesColorOf(index)} fillOpacity={0.15} strokeWidth={2} connectNulls isAnimationActive={false} />
            ))}
          </AreaChart>
        ) : (
          <LineChart {...common}>
            {axes}
            {names.map((name, index) => (
              <Line key={name} dataKey={name} type="monotone" stroke={seriesColorOf(index)} strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>

      {selected !== null && page && (
        <DrillDownPanel
          query={query}
          slice={sliceOf(times, selected, data.to)}
          values={data.points[selected]?.values ?? {}}
          groups={data.groups}
          page={page}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

interface DrillDownPanelProps {
  query: AlertQueryDefinition;
  slice: { from: Date; to: Date };
  values: Record<string, number>;
  groups: readonly string[];
  page: 'traces' | 'logs';
  onClose: () => void;
}

/** The groups of the point chosen, each leading to its traces or logs in the slice of time of the point. */
function DrillDownPanel({ query, slice, values, groups, page, onClose }: DrillDownPanelProps) {
  const present = groups.filter((group) => values[group] !== undefined);
  const ignored = new Set(present.flatMap((group) => drillDownOf(query, { ...slice, group })?.ignored ?? []));

  return (
    <div className="absolute right-2 top-2 z-10 w-72 border-2 border-border bg-card p-3 shadow-brutalist" role="dialog" aria-label="Open the events of this point">
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {format(slice.from, 'MMM d, HH:mm')} – {format(slice.to, 'HH:mm')}
        </p>
        <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Close" onClick={onClose}>
          <X className="h-3 w-3" />
        </Button>
      </div>
      <ul className="max-h-40 space-y-1 overflow-y-auto">
        {present.map((group) => {
          const drill = drillDownOf(query, { ...slice, group });
          return (
            drill && (
              <li key={group}>
                <Link to={drill.path} className="flex items-center gap-2 px-1 py-1 text-sm hover:bg-accent">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: seriesColorOf(groups.indexOf(group)) }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{groupNameOf(group)}</span>
                  <span className="font-mono text-xs text-muted-foreground">{values[group]}</span>
                  <ArrowRight className="h-3 w-3 shrink-0" aria-label={`Open the ${page}`} />
                </Link>
              </li>
            )
          );
        })}
      </ul>
      {ignored.size > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">The {page} list cannot apply: {[...ignored].join(', ')}.</p>
      )}
    </div>
  );
}
