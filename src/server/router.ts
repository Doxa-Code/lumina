import type { Container, McpAccess, SupportCenter } from './container.js';
import { mergeRouters, router } from './kernel/infra/drivers/trpc/trpc.js';
import { createAlertRouter } from './modules/alerts/infra/drivers/trpc/alert-router.js';
import { createUptimeRouter } from './modules/uptime/infra/drivers/trpc/uptime-router.js';
import { createStatusPageRouter } from './modules/status-pages/infra/drivers/trpc/status-page-router.js';
import { createRunbookRouter } from './modules/runbooks/infra/drivers/trpc/runbook-router.js';
import { createHelpdeskRouter } from './modules/helpdesk/infra/drivers/trpc/helpdesk-router.js';
import { createAssistantRouter, type ProjectToolsOf } from './modules/assistant/infra/drivers/trpc/assistant-router.js';
import { PlatformProjectTools } from './modules/assistant/infra/drivers/platform/platform-project-tools.js';
import type { PlatformOperations } from './modules/mcp/infra/drivers/mcp/platform-operations.js';
import { contextFor } from './modules/identity/infra/drivers/trpc/create-context.js';
import { createBrowserRouter } from './modules/browser/infra/drivers/trpc/browser-router.js';
import { createDeploymentRouter } from './modules/deployments/infra/drivers/trpc/deployment-router.js';
import { createSupportRouter } from './modules/support/infra/drivers/trpc/support-router.js';
import { createAccountRouter } from './modules/identity/infra/drivers/trpc/account-router.js';
import { createMcpRouter } from './modules/mcp/infra/drivers/trpc/mcp-router.js';
import { authRouter } from './modules/identity/infra/drivers/trpc/auth-router.js';
import { createPasswordResetRouter } from './modules/identity/infra/drivers/trpc/password-reset-router.js';
import { organizationsRouter } from './modules/identity/infra/drivers/trpc/organizations-router.js';
import { projectsRouter } from './modules/identity/infra/drivers/trpc/projects-router.js';
import { createErrorsRouter } from './modules/errors/infra/drivers/trpc/errors-router.js';
import { createDashboardsRouter } from './modules/dashboards/infra/drivers/trpc/dashboards-router.js';
import { createServicesRouter, createSpansRouter } from './modules/tracing/infra/drivers/trpc/tracing-routers.js';
import { tracesRouter } from '../interface/trpc/routers/traces.router.js';
import { createLogsModuleRouter } from './modules/logs/infra/drivers/trpc/logs-router.js';
import { logsRouter } from '../interface/trpc/routers/logs.router.js';
import { queriesRouter } from '../interface/trpc/routers/queries.router.js';
import { metricsRouter } from '../interface/trpc/routers/metrics.router.js';
import { alertsRouter } from '../interface/trpc/routers/alerts.router.js';

export function createAppRouter(container: Container, supportCenter: SupportCenter, mcpAccess: McpAccess) {
  // The project assistant reads the project through the procedures of this very router: built on first use.
  let platformOperations: PlatformOperations | undefined;
  const projectToolsOf: ProjectToolsOf = (context) => {
    platformOperations ??= mcpAccess.platformOperations(appRouter, contextFor);
    return new PlatformProjectTools(platformOperations, context);
  };

  const appRouter = router({
    auth: authRouter,
    account: createAccountRouter(container),
    passwordReset: createPasswordResetRouter(container),
    organizations: organizationsRouter,
    projects: projectsRouter,
    traces: tracesRouter,
    spans: createSpansRouter(container),
    services: createServicesRouter(container),
    logs: mergeRouters(logsRouter, createLogsModuleRouter(container)),
    errors: createErrorsRouter(container),
    queries: queriesRouter,
    metrics: metricsRouter,
    alerts: mergeRouters(alertsRouter, createAlertRouter(container)),
    dashboards: createDashboardsRouter(container),
    support: createSupportRouter(supportCenter),
    deployments: createDeploymentRouter(supportCenter),
    browser: createBrowserRouter(supportCenter),
    uptime: createUptimeRouter(supportCenter),
    statusPages: createStatusPageRouter(supportCenter),
    runbooks: createRunbookRouter(supportCenter),
    helpdesk: createHelpdeskRouter(supportCenter),
    assistant: createAssistantRouter(supportCenter, projectToolsOf),
    mcp: createMcpRouter(mcpAccess),
  });
  return appRouter;
}

export type AppRouter = ReturnType<typeof createAppRouter>;
