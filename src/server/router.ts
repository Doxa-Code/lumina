import { router } from './kernel/infra/drivers/trpc/trpc.js';
import { authRouter } from './modules/identity/infra/drivers/trpc/auth-router.js';
import { organizationsRouter } from './modules/identity/infra/drivers/trpc/organizations-router.js';
import { projectsRouter } from './modules/identity/infra/drivers/trpc/projects-router.js';
import { tracesRouter } from '../interface/trpc/routers/traces.router.js';
import { logsRouter } from '../interface/trpc/routers/logs.router.js';
import { errorsRouter } from '../interface/trpc/routers/errors.router.js';
import { queriesRouter } from '../interface/trpc/routers/queries.router.js';
import { metricsRouter } from '../interface/trpc/routers/metrics.router.js';
import { alertsRouter } from '../interface/trpc/routers/alerts.router.js';
import { dashboardsRouter } from '../interface/trpc/routers/dashboards.router.js';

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
