import type { BadgeTone } from '../../components/ui/badge';

export type DeploymentVerdict = 'worse' | 'better' | 'unchanged' | 'not-enough-data';

const VERDICTS: Record<DeploymentVerdict, { label: string; tone: BadgeTone }> = {
  worse: { label: 'More failures after', tone: 'danger' },
  better: { label: 'Fewer failures after', tone: 'success' },
  unchanged: { label: 'No change', tone: 'neutral' },
  'not-enough-data': { label: 'Not enough traffic', tone: 'neutral' },
};

export const verdictBadge = (verdict: DeploymentVerdict) => VERDICTS[verdict];

/** A share of failed requests, 0 to 1, as a percentage; a dash when there were no requests. */
export function formatErrorRate(rate: number | null): string {
  if (rate === null) return '—';
  const percent = rate * 100;
  return `${percent < 10 && percent > 0 ? percent.toFixed(1) : Math.round(percent)}%`;
}

/** The command CI runs after a deploy, for the origin the app is served from. */
export function reportDeploymentCommand(origin: string): string {
  return [
    `curl -X POST ${origin}/v1/deployments \\`,
    `  -H "x-api-key: $TRACKLIME_API_KEY" \\`,
    `  -H "content-type: application/json" \\`,
    `  -d '{"serviceName":"checkout","version":"'"$VERSION"'","commitSha":"'"$GIT_SHA"'","environment":"production"}'`,
  ].join('\n');
}
