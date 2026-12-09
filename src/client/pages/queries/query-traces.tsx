import { useMemo } from 'react';
import { Card } from '../../components/ui/card';
import { TraceList } from '../../components/traces/trace-list';
import { useOpenTrace } from '../../hooks/use-open-trace';
import { trpc } from '../../lib/trpc';
import { queryTraceFilters } from './query-trace-filters';

interface QueryTracesProps {
  timeRange: string;
  filters: { field: string; operator: string; value: string }[];
  onCopySuccess?: () => void;
}

const LIMIT = 50;

/** The traces a query points at, each one opening in place as a graph. */
export function QueryTraces({ timeRange, filters, onCopySuccess }: QueryTracesProps) {
  const { list, ignored } = useMemo(() => queryTraceFilters({ timeRange, filters }), [timeRange, filters]);
  const { data: traces, isLoading } = trpc.traces.list.useQuery({ ...list, limit: LIMIT });
  const { openTraceId, toggleTrace } = useOpenTrace();

  return (
    <div className="space-y-3">
      {ignored.length > 0 && (
        <p className="text-sm text-muted-foreground">
          The trace list leaves out {ignored.length === 1 ? 'this filter' : 'these filters'}:{' '}
          <span className="font-mono text-foreground">{ignored.join(', ')}</span>. It filters traces by service
          (equals), status (equals) and name (contains).
        </p>
      )}
      <Card>
        <TraceList
          traces={traces ?? []}
          isLoading={isLoading}
          emptyMessage="No traces match this query in the selected time range."
          openTraceId={openTraceId}
          onToggle={toggleTrace}
          onCopySuccess={onCopySuccess}
        />
      </Card>
    </div>
  );
}
