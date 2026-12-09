/** The calls spans of one service made to spans of another, as counted in a period. */
export interface ServiceCallTally {
  callerService: string;
  calleeService: string;
  callCount: number;
  /** Calls whose span (the callee's) failed. */
  errorCount: number;
  /** Sum of the callee spans' durations. */
  totalDurationMs: number;
}

/**
 * One service depending on another: spans of the caller are parents of spans of the callee.
 * The edges of the service map.
 */
export interface ServiceDependency {
  callerService: string;
  calleeService: string;
  callCount: number;
  errorCount: number;
  /** Percentage of the calls that failed, 0 to 100. */
  errorRate: number;
  avgDurationMs: number;
}

/** The dependencies between services told by the tallies, busiest first. A service calling itself is no dependency. */
export function serviceDependencies(tallies: readonly ServiceCallTally[]): ServiceDependency[] {
  const totals = new Map<string, ServiceCallTally>();
  for (const tally of tallies) {
    if (tally.callerService === tally.calleeService || tally.callCount <= 0) continue;
    const key = JSON.stringify([tally.callerService, tally.calleeService]);
    const total = totals.get(key);
    totals.set(
      key,
      total
        ? {
            ...total,
            callCount: total.callCount + tally.callCount,
            errorCount: total.errorCount + tally.errorCount,
            totalDurationMs: total.totalDurationMs + tally.totalDurationMs,
          }
        : { ...tally },
    );
  }

  return [...totals.values()]
    .map((total) => ({
      callerService: total.callerService,
      calleeService: total.calleeService,
      callCount: total.callCount,
      errorCount: total.errorCount,
      errorRate: (total.errorCount / total.callCount) * 100,
      avgDurationMs: total.totalDurationMs / total.callCount,
    }))
    .sort((a, b) => b.callCount - a.callCount);
}
