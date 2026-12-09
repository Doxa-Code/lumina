import { describe, expect, it } from 'vitest';
import { formatErrorRate, reportDeploymentCommand, verdictBadge } from './deployment-impact-view';

describe('deployment impact view', () => {
  it('formats a share of failed requests as a percentage, with one decimal below 10%', () => {
    expect(formatErrorRate(null)).toBe('—');
    expect(formatErrorRate(0)).toBe('0%');
    expect(formatErrorRate(0.034)).toBe('3.4%');
    expect(formatErrorRate(0.15)).toBe('15%');
  });

  it('tells a worse deployment as danger', () => {
    expect(verdictBadge('worse')).toEqual({ label: 'More failures after', tone: 'danger' });
  });

  it('points the CI command at the origin of the app', () => {
    expect(reportDeploymentCommand('https://tracklime.io')).toContain('curl -X POST https://tracklime.io/v1/deployments');
  });
});
