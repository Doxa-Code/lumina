import { NotFoundError } from '../../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import type { McpConnectionSummary } from '../dto/mcp-dto.js';
import type { McpConnectionRepository } from './mcp-ports.js';

export class McpConnectionNotFoundError extends NotFoundError<'MCP_CONNECTION_NOT_FOUND'> {
  constructor() {
    super('MCP_CONNECTION_NOT_FOUND', 'The MCP connection does not exist for this user.');
  }
}

/** The apps the user connected over MCP, to see and revoke them. */
export class ListMcpConnections {
  constructor(private readonly connections: McpConnectionRepository) {}

  execute(input: { userId: string }): Promise<McpConnectionSummary[]> {
    return this.connections.listByUser(input.userId);
  }
}

/** Ends a connection of the user: its tokens stop working at once. */
export class RevokeMcpConnection {
  constructor(private readonly connections: McpConnectionRepository) {}

  async execute(input: { userId: string; connectionId: string }): Promise<Either<McpConnectionNotFoundError, void>> {
    return (await this.connections.delete(input.userId, input.connectionId)) ? right(undefined) : left(new McpConnectionNotFoundError());
  }
}
