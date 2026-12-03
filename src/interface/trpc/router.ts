import { router } from '../../server/kernel/infra/drivers/trpc/trpc.js';
import { authRouter } from '../../server/modules/identity/infra/drivers/trpc/auth-router.js';
import { organizationsRouter } from '../../server/modules/identity/infra/drivers/trpc/organizations-router.js';
import { projectsRouter } from '../../server/modules/identity/infra/drivers/trpc/projects-router.js';
import { tracesRouter } from './routers/traces.router.js';
import { logsRouter } from './routers/logs.router.js';
import { errorsRouter } from './routers/errors.router.js';
import { queriesRouter } from './routers/queries.router.js';
import { metricsRouter } from './routers/metrics.router.js';
import { alertsRouter } from './routers/alerts.router.js';
import { dashboardsRouter } from './routers/dashboards.router.js';

export const appRouter = router({
  auth: authRouter,
  organizations: organizationsRouter,
  projects: projectsRouter,
  traces: tracesRouter,
  logs: logsRouter,
  errors: errorsRouter,
  queries: queriesRouter,
  metrics: metricsRouter,
  alerts: alertsRouter,
  dashboards: dashboardsRouter,
});

export type AppRouter = typeof appRouter;
