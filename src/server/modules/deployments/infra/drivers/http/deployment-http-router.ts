import { type RequestHandler, Router } from 'express';
import { sendEither, sendInvalidBody } from '../../../../../kernel/infra/drivers/http/send-either.js';
import type { ReportDeployment } from '../../../application/usecases/report-deployment.js';
import { deploymentReportSchema } from '../trpc/deployment-router.js';

/**
 * POST /v1/deployments: CI tells a version of a service went out, with the project's API key.
 * `authorize` lets the request through with the project of the key in res.locals.apiKeyProjectId.
 */
export function createDeploymentHttpRouter(reportDeployment: ReportDeployment, authorize: RequestHandler): Router {
  const deploymentRouter = Router();
  deploymentRouter.post('/v1/deployments', authorize, (req, res, next) => {
    const parsed = deploymentReportSchema.safeParse(req.body);
    if (!parsed.success) {
      sendInvalidBody(res, 'DEPLOYMENT_INVALID', parsed.error.issues);
      return;
    }
    reportDeployment
      .execute({ projectId: String(res.locals.apiKeyProjectId), ...parsed.data })
      .then((reported) => sendEither(res, reported, 201))
      .catch(next);
  });
  return deploymentRouter;
}
