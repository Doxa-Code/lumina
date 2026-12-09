import type { ServiceEdge } from '../../components/visualizations/ServiceMap';
import type { RouterOutputs } from '../../lib/trpc';

export type ServiceDependency = RouterOutputs['services']['dependencies'][number];

/** The edges the service map draws: one per dependency between two services it shows. */
export function serviceMapEdges(dependencies: readonly ServiceDependency[], serviceNames: ReadonlySet<string>): ServiceEdge[] {
  return dependencies
    .filter((dependency) => serviceNames.has(dependency.callerService) && serviceNames.has(dependency.calleeService))
    .map((dependency) => ({ source: dependency.callerService, target: dependency.calleeService, requestCount: dependency.callCount }));
}

/** What a service calls (downstream) and what calls it (upstream). */
export function dependenciesOfService(serviceName: string, dependencies: readonly ServiceDependency[]) {
  return {
    downstream: dependencies.filter((dependency) => dependency.callerService === serviceName),
    upstream: dependencies.filter((dependency) => dependency.calleeService === serviceName),
  };
}
