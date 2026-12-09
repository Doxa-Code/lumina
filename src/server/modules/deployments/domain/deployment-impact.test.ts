import { describe, expect, it } from 'vitest';
import { assessDeploymentImpact } from './deployment-impact';

describe('assessDeploymentImpact', () => {
  it('says the deployment made things worse when the share of failed requests grew clearly', () => {
    expect(assessDeploymentImpact({ requests: 200, failedRequests: 2 }, { requests: 200, failedRequests: 20 })).toEqual({
      verdict: 'worse',
      errorRateBefore: 0.01,
      errorRateAfter: 0.1,
    });
  });

  it('says it made things better when the share of failed requests fell clearly', () => {
    expect(assessDeploymentImpact({ requests: 100, failedRequests: 30 }, { requests: 100, failedRequests: 5 }).verdict).toBe('better');
  });

  it('calls small changes unchanged', () => {
    expect(assessDeploymentImpact({ requests: 1000, failedRequests: 10 }, { requests: 1000, failedRequests: 12 }).verdict).toBe('unchanged');
  });

  it('does not judge with fewer than 20 requests on either side', () => {
    expect(assessDeploymentImpact({ requests: 19, failedRequests: 0 }, { requests: 500, failedRequests: 100 })).toEqual({
      verdict: 'not-enough-data',
      errorRateBefore: 0,
      errorRateAfter: 0.2,
    });
    expect(assessDeploymentImpact({ requests: 0, failedRequests: 0 }, { requests: 0, failedRequests: 0 }).errorRateAfter).toBeNull();
  });
});
