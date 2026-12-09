import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCommit, Rocket } from 'lucide-react';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Notice } from '../../components/ui/notice';
import { FormField } from '../../components/ui/form-field';
import { CodeBlock } from '../../components/ui/code-block';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { serializeErrorListSearchParams } from '../errors/error-list-search-params';
import { formatErrorRate, reportDeploymentCommand, verdictBadge } from './deployment-impact-view';
import { SourceMapsCard } from './source-maps-card';
import { PageHeader } from '../../components/ui/page-header';

type Deployment = RouterOutputs['deployments']['list'][number];

/** The versions that went out, and whether failures started after one of them. */
export function DeploymentsPage() {
  const { currentProject } = useProjectStore();
  const [reporting, setReporting] = useState(false);
  const deployments = trpc.deployments.list.useQuery(undefined, { enabled: !!currentProject });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deployments"
        description="Each version of a service, reported by CI or detected from a new service.version, with the failures of the hour after it."
        actions={
          <>
            <Button onClick={() => setReporting(true)}>
              <Rocket className="mr-2 h-4 w-4" />
              Report deployment
            </Button>
          </>
        }
      />

      {deployments.error && <Notice tone="error">{errorMessageOf(deployments.error)}</Notice>}

      <Card>
        {deployments.isLoading ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">Loading deployments…</CardContent>
        ) : !deployments.data || deployments.data.length === 0 ? (
          <CardContent className="py-12 text-center">
            <Rocket className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="font-medium">No deployments yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Set service.version on your telemetry resource, or report each deployment from CI with the command below.
            </p>
          </CardContent>
        ) : (
          <ul className="divide-y">
            {deployments.data.map((deployment) => (
              <DeploymentRow key={deployment.id} deployment={deployment} />
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Report deployments from CI</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Run this after each deploy with an API key of the project that can ingest. Reporting a version already detected completes it.
          </p>
          <CodeBlock code={reportDeploymentCommand(window.location.origin)} language="bash" />
        </CardContent>
      </Card>

      <SourceMapsCard />

      <ReportDeploymentDialog open={reporting} onOpenChange={setReporting} />
    </div>
  );
}

function DeploymentRow({ deployment }: { deployment: Deployment }) {
  const verdict = verdictBadge(deployment.impact.verdict);
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">{deployment.serviceName}</span>
        <span className="text-sm">{deployment.version}</span>
        {deployment.environment && <Badge>{deployment.environment}</Badge>}
        <Badge tone={deployment.source === 'reported' ? 'info' : 'neutral'}>{deployment.source === 'reported' ? 'Reported' : 'Detected'}</Badge>
        <Badge tone={verdict.tone}>{verdict.label}</Badge>
        <span className="ml-auto text-xs text-muted-foreground" title={new Date(deployment.deployedAt).toLocaleString()}>
          {timeAgo(deployment.deployedAt)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted-foreground">
        <span>
          Failed requests: {formatErrorRate(deployment.impact.errorRateBefore)} before → {formatErrorRate(deployment.impact.errorRateAfter)} after
        </span>
        {deployment.commitSha && (
          <span className="inline-flex items-center gap-1">
            <GitCommit className="h-3.5 w-3.5" aria-hidden="true" />
            {deployment.commitSha.slice(0, 7)}
          </span>
        )}
        {deployment.description && <span>{deployment.description}</span>}
      </div>
      {deployment.newErrorGroups.length > 0 && (
        <div className="text-sm">
          <span className="text-muted-foreground">New errors after it: </span>
          {deployment.newErrorGroups.map((errorGroup, index) => (
            <span key={errorGroup.id}>
              {index > 0 && ', '}
              <Link className="text-destructive hover:underline" to={serializeErrorListSearchParams('/errors', { search: errorGroup.title })}>
                {errorGroup.title}
              </Link>
            </span>
          ))}
        </div>
      )}
    </li>
  );
}

const EMPTY_REPORT = { serviceName: '', version: '', commitSha: '', environment: '', description: '' };

function ReportDeploymentDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [report, setReport] = useState(EMPTY_REPORT);
  const utils = trpc.useUtils();
  const reportDeployment = trpc.deployments.report.useMutation({
    onSuccess: async () => {
      await utils.deployments.list.invalidate();
      setReport(EMPTY_REPORT);
      onOpenChange(false);
    },
  });
  const field = (name: keyof typeof EMPTY_REPORT) => ({
    value: report[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setReport({ ...report, [name]: event.target.value }),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reportDeployment.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Report a deployment</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            reportDeployment.mutate(report);
          }}
        >
          <FormField label="Service">{(control) => <Input {...control} placeholder="checkout" required {...field('serviceName')} />}</FormField>
          <FormField label="Version">{(control) => <Input {...control} placeholder="2.4.0" required {...field('version')} />}</FormField>
          <FormField label="Commit (optional)">{(control) => <Input {...control} placeholder="a1b2c3d" {...field('commitSha')} />}</FormField>
          <FormField label="Environment (optional)">{(control) => <Input {...control} placeholder="production" {...field('environment')} />}</FormField>
          <FormField label="Description (optional)">{(control) => <Input {...control} placeholder="What changed" {...field('description')} />}</FormField>
          {reportDeployment.error && <Notice tone="error">{errorMessageOf(reportDeployment.error)}</Notice>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={reportDeployment.isPending}>
              {reportDeployment.isPending ? 'Reporting…' : 'Report'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
