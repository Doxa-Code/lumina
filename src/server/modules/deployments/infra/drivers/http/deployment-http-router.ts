import { type RequestHandler, Router } from 'express';
import { HTTP_STATUS } from '../../../../../../shared/app-error.js';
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
      res.status(400).json({ code: 'DEPLOYMENT_INVALID', error: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') });
      return;
    }
    reportDeployment
      .execute({ projectId: String(res.locals.apiKeyProjectId), ...parsed.data })
      .then((reported) => {
        if (reported.ok) {
          res.status(201).json(reported.value);
          return;
        }
        res.status(HTTP_STATUS[reported.error.kind]).json({ code: reported.error.code, error: reported.error.message, params: reported.error.params });
      })
      .catch(next);
  });
  return deploymentRouter;
}
