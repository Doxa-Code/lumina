import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, RefreshCw, Clock } from 'lucide-react';
import { ServiceMap, ServiceNode } from '../../components/visualizations/ServiceMap';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Notice } from '../../components/ui/notice';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { formatDuration } from '../../lib/utils';
import { serializeTracesFilters } from '../../hooks/useTracesFilters';
import { errorMessageOf } from '../../lib/error-messages';
import { dependenciesOfService, serviceMapEdges, type ServiceDependency } from './service-map-edges';

const TIME_RANGES = [
  { value: '15m', label: 'Last 15 minutes', ms: 15 * 60 * 1000 },
  { value: '1h', label: 'Last hour', ms: 60 * 60 * 1000 },
  { value: '6h', label: 'Last 6 hours', ms: 6 * 60 * 60 * 1000 },
  { value: '24h', label: 'Last 24 hours', ms: 24 * 60 * 60 * 1000 },
  { value: '7d', label: 'Last 7 days', ms: 7 * 24 * 60 * 60 * 1000 },
];

export function ServiceMapPage() {
  const navigate = useNavigate();
  const { currentProject } = useProjectStore();
  const [timeRange, setTimeRange] = useState('15m');
  const [selectedService, setSelectedService] = useState<ServiceNode | null>(null);
  // The instant the period ends at: when the page opened, the period changed or the user refreshed.
  const [now, setNow] = useState(() => Date.now());

  // Stabilize time range values to avoid infinite re-renders
  const { from, to } = useMemo(() => {
    const timeRangeMs = TIME_RANGES.find(r => r.value === timeRange)?.ms || (15 * 60 * 1000);
    return {
      from: new Date(now - timeRangeMs).toISOString(),
      to: new Date(now).toISOString(),
    };
  }, [timeRange, now]);

  // Fetch service statistics for the selected time range
  const { data: services, isLoading, isError, error, refetch } = trpc.traces.services.useQuery(
    { from, to },
    { enabled: !!currentProject }
  );

  // Who calls whom: the edges of the map.
  const period = useMemo(() => ({ from: new Date(from), to: new Date(to) }), [from, to]);
  const dependenciesQuery = trpc.services.dependencies.useQuery(period, { enabled: !!currentProject });
  const dependencies = useMemo(() => dependenciesQuery.data ?? [], [dependenciesQuery.data]);

  const handleRefresh = () => {
    setNow(Date.now());
    refetch();
    dependenciesQuery.refetch();
  };

  const { nodes, edges } = useMemo(() => {
    if (!services || services.length === 0) {
      return { nodes: [], edges: [] };
    }

    const nodes: ServiceNode[] = services.map(service => ({
      id: service.serviceName,
      name: service.serviceName,
      requestCount: service.spanCount,
      errorRate: service.spanCount > 0 ? (service.errorCount / service.spanCount) * 100 : 0,
      avgLatency: service.avgDurationMs || 0,
    }));

    return { nodes, edges: serviceMapEdges(dependencies, new Set(nodes.map(node => node.id))) };
  }, [services, dependencies]);

  const selectedDependencies = selectedService ? dependenciesOfService(selectedService.id, dependencies) : null;

  const handleNodeClick = (node: ServiceNode) => {
    setSelectedService(node);
  };

  const handleViewTraces = (serviceName: string) => {
    const url = '/traces' + serializeTracesFilters({ serviceName });
    navigate(url);
  };

  if (!currentProject) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Select a project to view service map</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/services')}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Services
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Service Dependency Map</h1>
            <p className="text-muted-foreground text-sm">
              Visualize service relationships and health
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <select
              value={timeRange}
              onChange={(e) => {
                setTimeRange(e.target.value);
                setNow(Date.now());
              }}
              className="border-2 border-border rounded px-3 py-1 text-sm bg-background"
            >
              {TIME_RANGES.map(range => (
                <option key={range.value} value={range.value}>
                  {range.label}
                </option>
              ))}
            </select>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Legend */}
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="font-bold">Node Size:</div>
              <div className="text-muted-foreground">Request volume</div>
            </div>
            <div className="flex items-center gap-2">
              <div className="font-bold">Edge Thickness:</div>
              <div className="text-muted-foreground">Call volume</div>
            </div>
            <div className="flex items-center gap-4">
              <div className="font-bold">Health:</div>
              <div className="flex items-center gap-1">
                <div className="w-4 h-4 rounded-full bg-green-500" />
                <span className="text-muted-foreground">Healthy (&lt;1% errors)</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-4 h-4 rounded-full bg-yellow-500" />
                <span className="text-muted-foreground">Degraded (1-5% errors)</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-4 h-4 rounded-full bg-red-500" />
                <span className="text-muted-foreground">Unhealthy (&gt;5% errors)</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Service Map */}
      {isLoading ? (
        <Card>
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center gap-2">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Loading services...</p>
            </div>
          </CardContent>
        </Card>
      ) : isError ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <Activity className="h-12 w-12 mx-auto mb-4 text-red-500/50" />
              <h3 className="font-medium mb-2">Failed to load service data</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {error?.message || 'An error occurred while fetching services'}
              </p>
              <Button onClick={handleRefresh} variant="outline">
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : nodes.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
              <h3 className="font-medium mb-2">No service data available</h3>
              <p className="text-sm text-muted-foreground mb-4">
                No traces found in the selected time range
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
        {dependenciesQuery.isError && (
          <Notice tone="error">
            Showing the services without their connections. {errorMessageOf(dependenciesQuery.error)}
          </Notice>
        )}
        <ServiceMap
          nodes={nodes}
          edges={edges}
          onNodeClick={handleNodeClick}
        />
        </>
      )}

      {/* Service Details Panel */}
      {selectedService && (
        <Card>
          <CardHeader>
            <CardTitle>Service Details: {selectedService.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Total Requests</div>
                <div className="text-2xl font-bold font-mono">
                  {selectedService.requestCount.toLocaleString()}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Error Rate</div>
                <div className={`text-2xl font-bold font-mono ${
                  selectedService.errorRate > 5 ? 'text-red-500' :
                  selectedService.errorRate > 1 ? 'text-yellow-500' :
                  'text-green-500'
                }`}>
                  {selectedService.errorRate.toFixed(2)}%
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Avg Latency</div>
                <div className="text-2xl font-bold font-mono">
                  {formatDuration(selectedService.avgLatency)}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Health Status</div>
                <div className={`text-2xl font-bold ${
                  selectedService.errorRate > 5 ? 'text-red-500' :
                  selectedService.errorRate > 1 ? 'text-yellow-500' :
                  'text-green-500'
                }`}>
                  {selectedService.errorRate > 5 ? 'Unhealthy' :
                   selectedService.errorRate > 1 ? 'Degraded' :
                   'Healthy'}
                </div>
              </div>
            </div>

            {/* Dependencies */}
            {selectedDependencies && (
              <div className="space-y-4">
                <DependencyList
                  title="Downstream Dependencies"
                  empty="No downstream dependencies"
                  dependencies={selectedDependencies.downstream}
                  serviceOf={dependency => dependency.calleeService}
                />
                <DependencyList
                  title="Upstream Dependencies"
                  empty="No upstream dependencies"
                  dependencies={selectedDependencies.upstream}
                  serviceOf={dependency => dependency.callerService}
                />
              </div>
            )}

            <div className="mt-6 flex gap-2">
              <Button onClick={() => handleViewTraces(selectedService.name)}>
                View Traces
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface DependencyListProps {
  title: string;
  empty: string;
  dependencies: ServiceDependency[];
  /** The service on the other end of each dependency. */
  serviceOf: (dependency: ServiceDependency) => string;
}

function DependencyList({ title, empty, dependencies, serviceOf }: DependencyListProps) {
  return (
    <div>
      <h3 className="font-bold mb-2">{title}</h3>
      <div className="space-y-2">
        {dependencies.length === 0 ? (
          <div className="text-sm text-muted-foreground">{empty}</div>
        ) : (
          dependencies.map(dependency => (
            <div key={serviceOf(dependency)} className="flex items-center justify-between gap-4 p-2 bg-muted/20 rounded">
              <span className="font-mono text-sm truncate">{serviceOf(dependency)}</span>
              <span className="flex items-center gap-4 text-sm text-muted-foreground shrink-0">
                <span>{dependency.callCount.toLocaleString()} {dependency.callCount === 1 ? 'call' : 'calls'}</span>
                <span className={dependency.errorRate > 5 ? 'text-red-500' : dependency.errorRate > 1 ? 'text-yellow-500' : undefined}>
                  {dependency.errorRate.toFixed(1)}% errors
                </span>
                <span>avg {formatDuration(dependency.avgDurationMs)}</span>
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
