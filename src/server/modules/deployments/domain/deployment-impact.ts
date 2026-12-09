/** Requests of a service in a window, and how many of them failed. */
export interface RequestCounts {
  requests: number;
  failedRequests: number;
}

export type DeploymentVerdict = 'worse' | 'better' | 'unchanged' | 'not-enough-data';

export interface DeploymentImpact {
  verdict: DeploymentVerdict;
  /** Share of failed requests in the window before the deployment, from 0 to 1; null without requests. */
  errorRateBefore: number | null;
  errorRateAfter: number | null;
}

/** Fewer requests than this on either side say nothing about the deployment. */
const MIN_REQUESTS = 20;
/** A change counts when the share of failed requests moves at least 2 points and by half... */
const MIN_POINTS = 0.02;
const MIN_RATIO = 1.5;

const rateOf = (counts: RequestCounts) => (counts.requests > 0 ? counts.failedRequests / counts.requests : null);

/** Did the deployment change the share of failed requests? Answers the first question of an incident. */
export function assessDeploymentImpact(before: RequestCounts, after: RequestCounts): DeploymentImpact {
  const errorRateBefore = rateOf(before);
  const errorRateAfter = rateOf(after);
  if (before.requests < MIN_REQUESTS || after.requests < MIN_REQUESTS || errorRateBefore === null || errorRateAfter === null) {
    return { verdict: 'not-enough-data', errorRateBefore, errorRateAfter };
  }
  if (errorRateAfter - errorRateBefore >= MIN_POINTS && errorRateAfter >= errorRateBefore * MIN_RATIO) {
    return { verdict: 'worse', errorRateBefore, errorRateAfter };
  }
  if (errorRateBefore - errorRateAfter >= MIN_POINTS && errorRateBefore >= errorRateAfter * MIN_RATIO) {
    return { verdict: 'better', errorRateBefore, errorRateAfter };
  }
  return { verdict: 'unchanged', errorRateBefore, errorRateAfter };
}
