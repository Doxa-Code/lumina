import { z } from 'zod';
import { right } from '../../../../../../shared/either.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { protectedProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { ApproveAuthorization, DenyAuthorization, ReviewAuthorizationRequest } from '../../../application/usecases/authorize-mcp-client.js';
import type { ListMcpConnections, RevokeMcpConnection } from '../../../application/usecases/manage-mcp-connections.js';
import { MCP_SCOPES } from '../../../domain/mcp-scopes.js';

export interface McpUseCases {
  reviewAuthorizationRequest: ReviewAuthorizationRequest;
  approveAuthorization: ApproveAuthorization;
  denyAuthorization: DenyAuthorization;
  listMcpConnections: ListMcpConnections;
  revokeMcpConnection: RevokeMcpConnection;
}

/** The query of /oauth/authorize as the consent screen read it; the use cases check what it means. */
const authorizationRequestSchema = z.object({
  clientId: z.string().max(200),
  redirectUri: z.string().max(2000),
  responseType: z.string().max(50),
  codeChallenge: z.string().max(200),
  codeChallengeMethod: z.string().max(20),
  scope: z.string().max(500).nullable(),
  state: z.string().max(2000).nullable(),
});

/** The consent screen of MCP clients, and the connections the signed-in user gave them. */
export function createMcpRouter(useCases: McpUseCases) {
  return router({
    reviewAuthorization: protectedProcedure.input(authorizationRequestSchema).query(({ input }) => unwrap(() => useCases.reviewAuthorizationRequest.execute(input))),

    approveAuthorization: protectedProcedure
      .input(z.object({ request: authorizationRequestSchema, grantedScopes: z.array(z.enum(MCP_SCOPES)) }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.approveAuthorization.execute({ userId: ctx.user.id, ...input }))),

    denyAuthorization: protectedProcedure.input(authorizationRequestSchema).mutation(({ input }) => unwrap(() => useCases.denyAuthorization.execute(input))),

    connections: protectedProcedure.query(({ ctx }) => unwrap(async () => right(await useCases.listMcpConnections.execute({ userId: ctx.user.id })))),

    revokeConnection: protectedProcedure
      .input(z.object({ connectionId: z.string().uuid() }))
      .mutation(({ ctx, input }) => unwrap(() => useCases.revokeMcpConnection.execute({ userId: ctx.user.id, connectionId: input.connectionId }))),
  });
}
