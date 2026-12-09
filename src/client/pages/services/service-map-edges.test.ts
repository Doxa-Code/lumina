import { describe, expect, it } from 'vitest';
import { dependenciesOfService, serviceMapEdges } from './service-map-edges';

const dependency = (callerService: string, calleeService: string, callCount = 1, errorRate = 0, avgDurationMs = 10) => ({
  callerService,
  calleeService,
  callCount,
  errorCount: Math.round((callCount * errorRate) / 100),
  errorRate,
  avgDurationMs,
});

describe('serviceMapEdges', () => {
  it('draws an edge from the caller to the callee, as thick as the calls', () => {
    expect(serviceMapEdges([dependency('shop', 'payments', 12)], new Set(['shop', 'payments']))).toEqual([
      { source: 'shop', target: 'payments', requestCount: 12 },
    ]);
  });

  it('leaves out an edge to a service the map does not show', () => {
    // A caller whose span started before the period has no node of its own.
    expect(serviceMapEdges([dependency('gateway', 'shop')], new Set(['shop']))).toEqual([]);
  });
});

describe('dependenciesOfService', () => {
  it('splits the dependencies of a service into what it calls and what calls it', () => {
    const dependencies = [dependency('shop', 'payments'), dependency('api', 'shop'), dependency('api', 'mail')];

    expect(dependenciesOfService('shop', dependencies)).toEqual({
      downstream: [dependency('shop', 'payments')],
      upstream: [dependency('api', 'shop')],
    });
  });
});
