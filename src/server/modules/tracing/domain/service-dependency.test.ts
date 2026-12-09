import { describe, expect, it } from 'vitest';
import { serviceDependencies } from './service-dependency.js';

const tally = (callerService: string, calleeService: string, callCount: number, errorCount = 0, totalDurationMs = 0) => ({
  callerService,
  calleeService,
  callCount,
  errorCount,
  totalDurationMs,
});

describe('serviceDependencies', () => {
  it('makes a dependency of the calls from one service to another', () => {
    expect(serviceDependencies([tally('shop', 'payments', 4, 1, 200)])).toEqual([
      { callerService: 'shop', calleeService: 'payments', callCount: 4, errorCount: 1, errorRate: 25, avgDurationMs: 50 },
    ]);
  });

  it('leaves out the calls a service makes to itself', () => {
    expect(serviceDependencies([tally('shop', 'shop', 10), tally('shop', 'payments', 1)]).map((d) => d.calleeService)).toEqual([
      'payments',
    ]);
  });

  it('adds up the tallies of the same caller and callee', () => {
    const [dependency] = serviceDependencies([tally('shop', 'payments', 1, 1, 30), tally('shop', 'payments', 3, 0, 90)]);

    expect(dependency).toMatchObject({ callCount: 4, errorCount: 1, errorRate: 25, avgDurationMs: 30 });
  });

  it('tells apart the two directions between the same services', () => {
    expect(serviceDependencies([tally('shop', 'payments', 1), tally('payments', 'shop', 1)])).toHaveLength(2);
  });

  it('lists the busiest dependencies first', () => {
    const dependencies = serviceDependencies([tally('shop', 'mail', 2), tally('shop', 'payments', 7), tally('api', 'shop', 5)]);

    expect(dependencies.map((d) => d.calleeService)).toEqual(['payments', 'shop', 'mail']);
  });

  it('ignores a tally without calls', () => {
    expect(serviceDependencies([tally('shop', 'payments', 0)])).toEqual([]);
  });
});
