import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { type Request, type Response, Router } from 'express';
import type { McpPrincipal } from '../../../application/dto/mcp-dto.js';
import type { AuthenticateMcpRequest } from '../../../application/usecases/authenticate-mcp-request.js';
import type { OperationTransport, PlatformOperations } from '../mcp/platform-operations.js';
import { MCP_PATH } from '../../../../../../shared/mcp-paths.js';
import { protectedResourceMetadataUrl } from './oauth-http-router.js';

const SERVER_INFO = { name: 'tracklime', title: 'Tracklime', version: '1.0.0' };

/** What the assistant reads once, when it connects: how the tools fit together. */
const INSTRUCTIONS = [
  'Tracklime is an observability platform: traces, logs, metrics, error groups, alerts, dashboards, deployments, uptime, status pages, runbooks, help desk and support timelines of end users.',
  'The tools mirror the web app and act as the user who connected, with their permissions.',
  'Most tools work inside a project and need its projectId: call organizations_list, then projects_list with an organization id.',
  'Times are ISO 8601 (e.g. 2026-12-09T12:00:00Z). Start a broad investigation with support_search, errors_list, traces_list or logs_search.',
  'A tool that fails answers isError with a JSON error code and message.',
].join(' ');

export interface McpHttpDependencies {
  appUrl: string;
  authenticateMcpRequest: AuthenticateMcpRequest;
  operations: PlatformOperations;
}

/** The 401 of RFC 6750 with the metadata of RFC 9728, from which an MCP client starts the OAuth flow. */
function askForToken(res: Response, appUrl: string, invalidToken: boolean): void {
  const challenge = [`resource_metadata="${protectedResourceMetadataUrl(appUrl)}"`, ...(invalidToken ? ['error="invalid_token"'] : [])].join(', ');
  res
    .status(401)
    .set('WWW-Authenticate', `Bearer ${challenge}`)
    .json({ error: invalidToken ? 'invalid_token' : 'unauthorized', error_description: 'Connect with OAuth to use the Tracklime MCP server.' });
}

const bearerToken = (req: Request) => /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? null;

/** One MCP server per request, for the connection the request authenticated as. */
function mcpServerFor(principal: McpPrincipal, operations: PlatformOperations, transport: OperationTransport): Server {
  const server = new Server(SERVER_INFO, { capabilities: { tools: {} }, instructions: INSTRUCTIONS });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: operations.list(principal) }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => operations.call(request.params.name, request.params.arguments, principal, transport));
  return server;
}

/**
 * POST /mcp: the MCP server (Streamable HTTP, stateless: each request carries its token and stands alone, so any
 * instance of Tracklime can answer it). GET and DELETE are refused: there is no session to stream or to end.
 */
export function createMcpHttpRouter(dependencies: McpHttpDependencies): Router {
  const { appUrl, authenticateMcpRequest, operations } = dependencies;
  const mcpRouter = Router();

  mcpRouter.post(MCP_PATH, (req, res, next) => {
    const token = bearerToken(req);
    if (!token) {
      askForToken(res, appUrl, false);
      return;
    }
    authenticateMcpRequest
      .execute(token)
      .then(async (principal) => {
        if (!principal.ok) {
          askForToken(res, appUrl, true);
          return;
        }
        const server = mcpServerFor(principal.value, operations, { req, res });
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.on('close', () => {
          void transport.close();
          void server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
      })
      .catch(next);
  });

  mcpRouter.all(MCP_PATH, (_req, res) => {
    res.status(405).set('Allow', 'POST').json({ error: 'method_not_allowed', error_description: 'The Tracklime MCP server takes POST only.' });
  });

  return mcpRouter;
}
