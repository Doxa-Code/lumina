import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { ListDeployments } from '../../../application/usecases/list-deployments.js';
import type { ReportDeployment } from '../../../application/usecases/report-deployment.js';

export interface DeploymentUseCases {
  listDeployments: ListDeployments;
  reportDeployment: ReportDeployment;
}

/** What a deployment report carries, from the screen or from CI. */
export const deploymentReportSchema = z.object({
  serviceName: z.string(),
  version: z.string(),
  commitSha: z.string().nullish(),
  description: z.string().nullish(),
  environment: z.string().nullish(),
  deployedAt: z.coerce.date().optional(),
});

export function createDeploymentRouter(useCases: DeploymentUseCases) {
  return router({
    list: projectProcedure.query(({ ctx }) =>
      unwrap(async () => right(await useCases.listDeployments.execute({ projectId: ctx.project.id }))),
    ),

    report: projectProcedure
      .input(deploymentReportSchema)
      .mutation(({ ctx, input }) => unwrap(() => useCases.reportDeployment.execute({ projectId: ctx.project.id, ...input }))),
  });
}
