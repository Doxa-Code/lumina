/** What an MCP connection may do: `read` runs the queries of the platform, `write` its mutations. */
export const MCP_SCOPES = ['read', 'write'] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

/** How a platform operation touches the data: reading it (query) or changing it (mutation). */
export type OperationKind = 'query' | 'mutation';

const isMcpScope = (value: string): value is McpScope => (MCP_SCOPES as readonly string[]).includes(value);

/** The scopes of an authorization or connection. Read is always there: whoever writes must see what they change. */
export class McpScopes {
  private constructor(private readonly scopes: ReadonlySet<McpScope>) {}

  static of(scopes: readonly McpScope[]): McpScopes {
    return new McpScopes(new Set<McpScope>(['read', ...scopes]));
  }

  /** The `scope` parameter of an OAuth request: unknown scopes are ignored, and naming none known asks for all. */
  static parse(scope: string | null | undefined): McpScopes {
    const known = (scope ?? '').split(/\s+/).filter(isMcpScope);
    return McpScopes.of(known.length > 0 ? known : MCP_SCOPES);
  }

  get list(): McpScope[] {
    return MCP_SCOPES.filter((scope) => this.scopes.has(scope));
  }

  allows(kind: OperationKind): boolean {
    return this.scopes.has(kind === 'query' ? 'read' : 'write');
  }

  /** The scopes of this request the user granted. */
  narrowTo(granted: readonly McpScope[]): McpScopes {
    return McpScopes.of(this.list.filter((scope) => granted.includes(scope)));
  }

  toString(): string {
    return this.list.join(' ');
  }
}
