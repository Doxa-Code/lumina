import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import type { Server } from 'http';
import { createExpressMiddleware } from '@trpc/server/adapters/express';
import { isLeft } from '../shared/either.js';
import { createAdapters, createContainer, createMcpAccess, createSupportCenter } from './container.js';
import { loadSupportCenterEnv } from './kernel/infra/drivers/env/support-center-env.js';
import { loadEnv } from './kernel/infra/drivers/env/env.js';
import { createAppRouter } from './router.js';
import { contextFor, createContext } from './modules/identity/infra/drivers/trpc/create-context.js';
import { createOAuthHttpRouter } from './modules/mcp/infra/drivers/http/oauth-http-router.js';
import { createMcpHttpRouter } from './modules/mcp/infra/drivers/http/mcp-http-router.js';
import { authMiddleware } from './modules/identity/infra/drivers/http/auth-middleware.js';
import { createTracesRouter } from '../infrastructure/otlp/http/traces.js';
import { createDeploymentHttpRouter } from './modules/deployments/infra/drivers/http/deployment-http-router.js';
import { firstSeenVersions } from './modules/deployments/application/usecases/detect-deployments.js';
import { requireApiKey } from './modules/identity/infra/drivers/http/require-api-key.js';
import { createSupportHttpRouter } from './modules/support/infra/drivers/http/support-http-router.js';
import { createBrowserHttpRouter } from './modules/browser/infra/drivers/http/browser-http-router.js';
import { createSdkScriptsRouter, esbuildBundle } from './modules/browser/infra/drivers/http/sdk-scripts.js';
import { builtDocsTextFiles, createDocsTextRouter, type DocsTextFiles } from './kernel/infra/drivers/http/docs-text-router.js';
import { compressResponses, createWebAppRouter } from './kernel/infra/drivers/http/web-delivery.js';
import { DOCS_ORIGIN_SENTINEL } from '../shared/docs-origin.js';
import { createLogsRouter } from '../infrastructure/otlp/http/logs.js';
import { createMetricsRouter } from '../infrastructure/otlp/http/metrics.js';
import { startScheduler, stopScheduler } from '../infrastructure/jobs/scheduler.js';
import { db } from '../infrastructure/database/connection.js';
import { telemetry, telemetryConfig } from '../infrastructure/database/telemetry-connection.js';
import { migrateTelemetryDatabase } from './kernel/infra/db/telemetry-schema.js';
import type { ViteDevServer } from 'vite';

const PORT = process.env.PORT || 3000;
const isDev = process.env.NODE_ENV !== 'production';

let mainServer: Server | null = null;
let vite: ViteDevServer | null = null;
let uptimeTimer: ReturnType<typeof setInterval> | null = null;

async function shutdown() {
  console.log('\nShutting down gracefully...');

  // Stop background jobs
  stopScheduler();
  if (uptimeTimer) clearInterval(uptimeTimer);

  if (vite) {
    await vite.close();
  }

  const closeServer = (server: Server | null) =>
    new Promise<void>((resolve) => {
      if (server) {
        server.close(() => resolve());
      } else {
        resolve();
      }
    });

  await closeServer(mainServer);

  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

async function main() {
  const env = loadEnv(process.env);
  if (isLeft(env)) {
    console.error(`Failed to start server: ${env.error.message}`);
    process.exit(1);
  }
  const supportCenterEnv = loadSupportCenterEnv(process.env);
  if (isLeft(supportCenterEnv)) {
    console.error(`Failed to start server: ${supportCenterEnv.error.message}`);
    process.exit(1);
  }
  // Spans, logs and metrics live in ClickHouse: its tables are created or migrated before anything reads them.
  const migrated = await migrateTelemetryDatabase(telemetryConfig);
  if (migrated.length > 0) console.log(`[Telemetry] Applied ClickHouse migrations: ${migrated.join(', ')}`);
  const supportCenter = createSupportCenter(db, telemetry, { ...supportCenterEnv.value, appUrl: env.value.appUrl });
  const container = createContainer(createAdapters(db, telemetry, env.value));
  const mcpAccess = createMcpAccess(db);
  const appRouter = createAppRouter(container, supportCenter, mcpAccess);
  const applyDataRetention = async () => {
    const { deleted } = await container.applyDataRetention.execute();
    console.log(`[Retention] Deleted ${deleted.logs} log(s), ${deleted.spans} span(s) and ${deleted.metrics} metric point(s)`);
  };
  const checkAlerts = async () => {
    const run = await container.runAlertChecks.execute();
    console.log(`[Alerts] Checked ${run.checked} alert(s), ${run.triggered} triggered`);
  };

  const app = express();
  // Production runs behind one reverse proxy (Traefik on Dokploy): take the client address it forwards.
  app.set('trust proxy', 1);

  app.use(compressResponses());
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  app.use(authMiddleware);

  app.use(
    '/api/trpc',
    createExpressMiddleware({
      router: appRouter,
      createContext: ({ req, res }) => createContext({ req, res }),
    })
  );

  // MCP: the OAuth server that connects an assistant, and the MCP server it then calls. Both announce APP_URL.
  const { appUrl } = env.value;
  if (appUrl) {
    app.use(createOAuthHttpRouter({ appUrl, ...mcpAccess }));
    app.use(createMcpHttpRouter({ appUrl, authenticateMcpRequest: mcpAccess.authenticateMcpRequest, operations: mcpAccess.platformOperations(appRouter, contextFor) }));
  } else {
    console.warn('[MCP] APP_URL is not set: the MCP server and its OAuth endpoints are off.');
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // OTLP endpoints on same server
  app.use(
    createTracesRouter({
      onSpansStored: (projectId, storedSpans) => supportCenter.detectDeployments.execute(projectId, firstSeenVersions(storedSpans)),
    }),
  );
  app.use(createDeploymentHttpRouter(supportCenter.reportDeployment, requireApiKey(supportCenter.apiKeyCredentials, 'ingest')));
  app.use(createBrowserHttpRouter(supportCenter, requireApiKey(supportCenter.apiKeyCredentials, 'ingest')));
  app.use(createSupportHttpRouter(supportCenter.getTimeline, requireApiKey(supportCenter.apiKeyCredentials, 'read')));
  if (isDev) app.use(createSdkScriptsRouter(esbuildBundle));
  app.use(createLogsRouter(container.ingestLogs));
  app.use(createMetricsRouter());

  if (isDev) {
    // Vite dev server as middleware (dynamic import to avoid bundling in production)
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
      root: 'src/client',
    });
    const devServer = vite;

    // The docs as text for language models, generated from the docs content on each request.
    app.use(
      createDocsTextRouter(async () => {
        const docs = (await devServer.ssrLoadModule('/pages/docs/llms-txt.ts')) as { docsTextFiles: (origin: string) => DocsTextFiles };
        return docs.docsTextFiles(DOCS_ORIGIN_SENTINEL);
      }),
    );
    app.use(vite.middlewares);
  } else {
    // The docs as text for language models, written by `npm run build:docs-text`.
    app.use(createDocsTextRouter(builtDocsTextFiles()));
    // The built web app, compressed and cached by the browsers.
    app.use(createWebAppRouter('dist/web'));
  }

  mainServer = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`  - Frontend: http://localhost:${PORT}`);
    console.log(`  - API: http://localhost:${PORT}/api/trpc`);
    console.log(`  - OTLP Traces: POST http://localhost:${PORT}/v1/traces`);
    console.log(`  - OTLP Logs: POST http://localhost:${PORT}/v1/logs`);
    console.log(`  - OTLP Metrics: POST http://localhost:${PORT}/v1/metrics`);
    console.log(`  - MCP: POST http://localhost:${PORT}/mcp (OAuth)`);

    // Start background jobs for alerts, SLOs, and anomaly detection
    startScheduler({ checkAlerts, applyDataRetention });
    uptimeTimer = setInterval(() => {
      supportCenter.runDueUptimeChecks
        .execute()
        .then((run) => run.checked > 0 && console.log(`[Uptime] Checked ${run.checked} monitor(s): ${run.wentDown} down, ${run.recovered} recovered`))
        .catch((error: unknown) => console.error('[Uptime] Checks failed:', error));
    }, 60_000);
    console.log(`  - Background Jobs: Started (alerts, SLOs, anomaly detection)`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
