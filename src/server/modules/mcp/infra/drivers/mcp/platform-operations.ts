import { type AnyProcedure, type AnyRouter, TRPCError } from '@trpc/server';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { Context } from '../../../../../kernel/infra/drivers/trpc/context.js';
import { appErrorOf } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { createCallerFactory, type ProcedureAccess, procedureAccess } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { McpPrincipal } from '../../../application/dto/mcp-dto.js';
import { McpScopes, type OperationKind } from '../../../domain/mcp-scopes.js';

/**
 * Procedures the MCP server never offers: signing in or up, the user's own credentials, and the consent of MCP
 * itself (an assistant must not approve its own access). Everything else of the platform is offered.
 */
const WITHHELD_OPERATIONS = ['auth.register', 'auth.login', 'account.', 'passwordReset.', 'mcp.'];

type JsonSchema = Record<string, unknown>;

/** A tool as the MCP `tools/list` answer describes it. */
export interface PlatformTool {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema & { type: 'object' };
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean };
}

/** The `tools/call` answer: the value of the operation as JSON text, or why it failed. */
export interface ToolAnswer {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
}

interface Operation {
  path: string;
  kind: OperationKind;
  access: ProcedureAccess;
  /** Whether the procedure reads an input at all. */
  takesInput: boolean;
  /** Whether projectId is part of the procedure input (such as projects_get), not only the project to run in. */
  inputHasProjectId: boolean;
  tool: PlatformTool;
}

/** The HTTP request and response of the MCP call, which the tRPC context carries. */
export type OperationTransport = Pick<Context, 'req' | 'res'>;

/** Builds the tRPC context of an operation: the user of the connection and, for a project operation, the project. */
export type OperationContext = (input: OperationTransport & { userId: string; projectId: string | null }) => Promise<Context>;

const PROJECT_ID_PROPERTY = {
  type: 'string',
  format: 'uuid',
  description: 'The project to run in: an id from projects_list (after organizations_list).',
};

export const toolNameOf = (path: string) => path.replace(/\./g, '_');

const isWithheld = (path: string) => WITHHELD_OPERATIONS.some((withheld) => (withheld.endsWith('.') ? path.startsWith(withheld) : path === withheld));

/** Operations that delete or merge away what the user had: an MCP client may ask before running them. */
const DESTRUCTIVE = /\.(delete\w*|remove\w*|purgeData|merge)$/;

/** The JSON Schema of the procedure input, an object as MCP requires, with the project to run in when it needs one. */
function inputSchemaOf(procedure: AnyProcedure, access: ProcedureAccess): JsonSchema & { type: 'object'; properties: Record<string, unknown> } {
  const parsers = procedure._def.inputs.filter((parser): parser is z.ZodTypeAny => parser instanceof z.ZodType);
  const merged = parsers.reduce<z.ZodTypeAny | null>((all, parser) => (all && all instanceof z.ZodObject && parser instanceof z.ZodObject ? all.merge(parser) : parser), null);
  const converted = merged ? (zodToJsonSchema(merged, { $refStrategy: 'none', pipeStrategy: 'input', effectStrategy: 'input' }) as JsonSchema) : {};
  const schema: JsonSchema = { ...converted };
  delete schema.$schema;
  const properties = (schema.properties ?? {}) as Record<string, unknown>;
  const required = (schema.required ?? []) as string[];
  if (access !== 'project' || 'projectId' in properties) return { ...schema, type: 'object', properties, required };
  return { ...schema, type: 'object', properties: { projectId: PROJECT_ID_PROPERTY, ...properties }, required: ['projectId', ...required] };
}

const asJson = (value: unknown) => JSON.stringify(value ?? null, (_key, inner: unknown) => (typeof inner === 'bigint' ? inner.toString() : inner));

const failure = (error: Record<string, unknown>): ToolAnswer => ({ content: [{ type: 'text', text: asJson(error) }], isError: true });

/** The answer to an operation that failed: its code and message, never internals. */
function answerTo(error: unknown): ToolAnswer {
  if (!(error instanceof TRPCError)) return failure({ error: 'UNEXPECTED_ERROR', message: 'Unexpected error.' });
  const appError = appErrorOf(error);
  if (appError) return failure({ error: appError.code, kind: appError.kind, message: error.message, params: appError.params });
  if (error.code === 'INTERNAL_SERVER_ERROR') {
    console.error('[MCP] Operation failed:', error.cause ?? error);
    return failure({ error: 'UNEXPECTED_ERROR', message: 'Unexpected error.' });
  }
  return failure({ error: error.code, message: error.message });
}

const withoutProjectId = (record: Record<string, unknown>) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'projectId'));

/** A query that runs inside a project, whose input does not name the project itself. */
const isProjectQuery = (operation: Operation) => operation.kind === 'query' && operation.access === 'project' && !operation.inputHasProjectId;

/** The procedure of a caller at a path such as `traces.list`. */
function procedureAt(caller: unknown, path: string): ((input: unknown) => Promise<unknown>) | null {
  const found = path.split('.').reduce<unknown>((node, key) => (node == null ? null : (node as Record<string, unknown>)[key]), caller);
  return typeof found === 'function' ? (found as (input: unknown) => Promise<unknown>) : null;
}

/**
 * The platform as MCP tools: every procedure of the app router becomes a tool named after its path, described by
 * the catalog, with its input schema. A tool runs the procedure exactly as the web app does, as the user who
 * connected, so the same rules, permissions and errors apply.
 */
export class PlatformOperations {
  private readonly operations: ReadonlyMap<string, Operation>;
  private readonly callerOf: (context: Context) => unknown;

  constructor(
    appRouter: AnyRouter,
    descriptions: Readonly<Record<string, string>>,
    private readonly contextOf: OperationContext,
  ) {
    this.callerOf = createCallerFactory(appRouter);
    const procedures = appRouter._def.procedures as Record<string, AnyProcedure>;
    const operations = Object.entries(procedures)
      .filter(([path, procedure]) => !isWithheld(path) && procedure._def.type !== 'subscription')
      .map(([path, procedure]): Operation => {
        const kind = procedure._def.type as OperationKind;
        const access = procedureAccess(procedure);
        const inputSchema = inputSchemaOf(procedure, access);
        return {
          path,
          kind,
          access,
          takesInput: procedure._def.inputs.length > 0,
          inputHasProjectId: inputSchema.properties.projectId !== undefined && inputSchema.properties.projectId !== PROJECT_ID_PROPERTY,
          tool: {
            name: toolNameOf(path),
            title: path,
            description: descriptions[path] ?? `Runs ${path}.`,
            inputSchema,
            annotations: { readOnlyHint: kind === 'query', destructiveHint: kind === 'mutation' && DESTRUCTIVE.test(path), idempotentHint: kind === 'query', openWorldHint: false },
          },
        };
      });
    this.operations = new Map(operations.map((operation) => [operation.tool.name, operation]));
  }

  /** The paths of the procedures offered as tools. */
  get paths(): string[] {
    return [...this.operations.values()].map((operation) => operation.path);
  }

  /** The tools a connection may use: a connection without `write` does not even see the mutations. */
  list(principal: McpPrincipal): PlatformTool[] {
    const scopes = McpScopes.of(principal.scopes);
    return [...this.operations.values()].filter((operation) => scopes.allows(operation.kind)).map((operation) => operation.tool);
  }

  async call(name: string, args: Record<string, unknown> | undefined, principal: McpPrincipal, transport: OperationTransport): Promise<ToolAnswer> {
    const operation = this.operations.get(name);
    if (!operation) return failure({ error: 'UNKNOWN_TOOL', message: `There is no tool named ${name}.` });
    if (!McpScopes.of(principal.scopes).allows(operation.kind)) {
      return failure({ error: 'INSUFFICIENT_SCOPE', message: 'This connection was not granted the write scope. Reconnect the app and allow changes to use this tool.' });
    }

    const { projectId, ...rest } = args ?? {};
    const input = operation.inputHasProjectId ? (args ?? {}) : rest;
    const context = await this.contextOf({ ...transport, userId: principal.userId, projectId: typeof projectId === 'string' ? projectId : null });
    return this.run(operation, input, context);
  }

  /**
   * The queries of a project as tools to run inside a request that already has the project (such as the project
   * assistant's): their schema has no projectId, because the request gives it.
   */
  projectQueries(): PlatformTool[] {
    return [...this.operations.values()].filter(isProjectQuery).map(({ tool }) => {
      const properties = withoutProjectId((tool.inputSchema.properties ?? {}) as Record<string, unknown>);
      const required = ((tool.inputSchema.required ?? []) as string[]).filter((key) => key !== 'projectId');
      return { ...tool, inputSchema: { ...tool.inputSchema, properties, required } };
    });
  }

  /** Runs one of the project queries in the context of a request: as its user, in its project, whatever the arguments say. */
  async runInProject(name: string, args: Record<string, unknown>, context: Context): Promise<ToolAnswer> {
    const operation = this.operations.get(name);
    if (!operation || !isProjectQuery(operation)) return failure({ error: 'UNKNOWN_TOOL', message: `There is no tool named ${name}.` });
    return this.run(operation, withoutProjectId(args), context);
  }

  private async run(operation: Operation, input: Record<string, unknown>, context: Context): Promise<ToolAnswer> {
    if (operation.access === 'project' && !context.project) {
      return failure({ error: 'PROJECT_NOT_FOUND', message: 'Pass the projectId of a project you are a member of: list them with organizations_list and projects_list.' });
    }

    const procedure = procedureAt(this.callerOf(context), operation.path);
    if (!procedure) return failure({ error: 'UNKNOWN_TOOL', message: `There is no tool named ${operation.tool.name}.` });
    return procedure(operation.takesInput ? input : undefined).then(
      (value): ToolAnswer => ({ content: [{ type: 'text', text: asJson(value) }] }),
      answerTo,
    );
  }
}
