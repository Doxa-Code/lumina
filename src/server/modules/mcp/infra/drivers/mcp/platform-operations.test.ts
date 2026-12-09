import { z } from 'zod';
import { describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../../../../../shared/app-error.js';
import { left, right } from '../../../../../../shared/either.js';
import type { Context } from '../../../../../kernel/infra/drivers/trpc/context.js';
import { unwrap } from '../../../../../kernel/infra/drivers/trpc/to-transport-error.js';
import { projectProcedure, protectedProcedure, publicProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import type { McpPrincipal } from '../../../application/dto/mcp-dto.js';
import { OPERATION_DESCRIPTIONS } from './operation-descriptions.js';
import { PlatformOperations, type OperationContext } from './platform-operations.js';

const ADA: McpPrincipal = { userId: 'ada', connectionId: 'k1', scopes: ['read', 'write'] };
const READ_ONLY: McpPrincipal = { ...ADA, scopes: ['read'] };
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';

class RunbookNotFound extends NotFoundError<'RUNBOOK_NOT_FOUND'> {
  constructor() {
    super('RUNBOOK_NOT_FOUND', 'The runbook does not exist in this project.');
  }
}

const appRouter = router({
  auth: router({
    login: publicProcedure.input(z.object({ email: z.string() })).mutation(() => 'token'),
    me: protectedProcedure.query(({ ctx }) => ({ id: ctx.user.id })),
  }),
  account: router({ changePassword: protectedProcedure.mutation(() => null) }),
  mcp: router({ approveAuthorization: protectedProcedure.mutation(() => null) }),
  projects: router({
    get: protectedProcedure.input(z.object({ projectId: z.string().uuid() })).query(({ input }) => ({ id: input.projectId })),
  }),
  traces: router({
    list: projectProcedure
      .input(z.object({ from: z.coerce.date().optional(), limit: z.number().optional() }))
      .query(({ ctx, input }) => ({ projectId: ctx.project.id, from: input.from ?? null, at: new Date('2026-12-09T12:00:00Z'), total: BigInt(3) })),
  }),
  runbooks: router({
    list: projectProcedure.query(() => []),
    delete: projectProcedure
      .input(z.object({ id: z.string() }))
      .mutation(({ input }) => unwrap(async () => (input.id === 'r1' ? right(undefined) : left(new RunbookNotFound())))),
    broken: projectProcedure.query((): string => {
      // A bug in a procedure: the edge answers a generic error and never its internals.
      return JSON.parse('{ secret internals');
    }),
  }),
});

function setup() {
  const contexts: Array<{ userId: string; projectId: string | null }> = [];
  const contextOf: OperationContext = async ({ userId, projectId }) => {
    const input = { userId, projectId };
    contexts.push(input);
    const context: Context = { req: {} as never, res: {} as never, user: { id: input.userId, toJSON: () => ({}) } };
    if (input.projectId === PROJECT) context.project = { id: PROJECT, organizationId: 'o1', name: 'Shop', slug: 'shop', environment: 'production' };
    return context;
  };
  return { operations: new PlatformOperations(appRouter, { 'traces.list': 'Searches traces.' }, contextOf), contexts };
}

const TRANSPORT = { req: {} as never, res: {} as never };
const textOf = (answer: { content: Array<{ text: string }> }) => JSON.parse(answer.content[0]!.text) as Record<string, unknown>;

describe('the tools of the platform', () => {
  it('offers every procedure as a tool named after its path, except signing in, credentials and the MCP consent', () => {
    expect(setup().operations.list(ADA).map((tool) => tool.name)).toEqual(['auth_me', 'projects_get', 'traces_list', 'runbooks_list', 'runbooks_delete', 'runbooks_broken']);
  });

  it('shows a read-only connection only the queries', () => {
    expect(setup().operations.list(READ_ONLY).map((tool) => tool.name)).not.toContain('runbooks_delete');
  });

  it('describes each tool, with the project to run in as a required input of project operations', () => {
    const tool = setup().operations.list(ADA).find((candidate) => candidate.name === 'traces_list')!;
    expect(tool).toMatchObject({
      title: 'traces.list',
      description: 'Searches traces.',
      annotations: { readOnlyHint: true, destructiveHint: false },
      inputSchema: {
        type: 'object',
        required: ['projectId'],
        properties: { projectId: { type: 'string', format: 'uuid' }, from: { type: 'string', format: 'date-time' }, limit: { type: 'number' } },
      },
    });
    expect(tool.inputSchema).not.toHaveProperty('$schema');
  });

  it('marks deleting operations as destructive', () => {
    const tool = setup().operations.list(ADA).find((candidate) => candidate.name === 'runbooks_delete')!;
    expect(tool.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });
});

describe('calling a tool', () => {
  it('runs the procedure as the user of the connection, in the project given, and answers JSON', async () => {
    const { operations, contexts } = setup();
    const answer = await operations.call('traces_list', { projectId: PROJECT, from: '2026-12-01T00:00:00Z' }, ADA, TRANSPORT);

    expect(answer.isError).toBeUndefined();
    expect(textOf(answer)).toEqual({ projectId: PROJECT, from: '2026-12-01T00:00:00.000Z', at: '2026-12-09T12:00:00.000Z', total: '3' });
    expect(contexts).toEqual([{ userId: 'ada', projectId: PROJECT }]);
  });

  it('keeps projectId in the input of an operation that reads it', async () => {
    expect(textOf(await setup().operations.call('projects_get', { projectId: PROJECT }, ADA, TRANSPORT))).toEqual({ id: PROJECT });
  });

  it('runs an operation without input', async () => {
    expect(textOf(await setup().operations.call('auth_me', {}, ADA, TRANSPORT))).toEqual({ id: 'ada' });
  });

  it('refuses a project operation without a project of the user', async () => {
    const answer = await setup().operations.call('runbooks_list', { projectId: '00000000-0000-4000-8000-000000000000' }, ADA, TRANSPORT);
    expect(answer.isError).toBe(true);
    expect(textOf(answer).error).toBe('PROJECT_NOT_FOUND');
  });

  it('refuses a mutation to a read-only connection, and a tool that is not offered', async () => {
    const { operations } = setup();
    expect(textOf(await operations.call('runbooks_delete', { projectId: PROJECT, id: 'r1' }, READ_ONLY, TRANSPORT)).error).toBe('INSUFFICIENT_SCOPE');
    expect(textOf(await operations.call('auth_login', { email: 'x' }, ADA, TRANSPORT)).error).toBe('UNKNOWN_TOOL');
    expect(textOf(await operations.call('mcp_approveAuthorization', {}, ADA, TRANSPORT)).error).toBe('UNKNOWN_TOOL');
  });

  it('answers the code of an application error, and the issues of an invalid input', async () => {
    const { operations } = setup();
    expect(textOf(await operations.call('runbooks_delete', { projectId: PROJECT, id: 'r2' }, ADA, TRANSPORT))).toMatchObject({ error: 'RUNBOOK_NOT_FOUND', kind: 'NOT_FOUND' });
    const invalid = await operations.call('traces_list', { projectId: PROJECT, limit: 'ten' }, ADA, TRANSPORT);
    expect(invalid.isError).toBe(true);
    expect(textOf(invalid).error).toBe('BAD_REQUEST');
  });

  it('never answers the internals of an unexpected failure', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const answer = await setup().operations.call('runbooks_broken', { projectId: PROJECT }, ADA, TRANSPORT);
    expect(textOf(answer)).toEqual({ error: 'UNEXPECTED_ERROR', message: 'Unexpected error.' });
    logged.mockRestore();
  });
});

describe('the queries of a project, run in a request that already has the project', () => {
  const CONTEXT: Context = {
    req: {} as never,
    res: {} as never,
    user: { id: 'ada', toJSON: () => ({}) },
    project: { id: PROJECT, organizationId: 'o1', name: 'Shop', slug: 'shop', environment: 'production' },
  };

  it('offers only the queries of a project, without the projectId the request already gives', () => {
    const tools = setup().operations.projectQueries();

    expect(tools.map((tool) => tool.name)).toEqual(['traces_list', 'runbooks_list', 'runbooks_broken']);
    expect(tools[0]?.inputSchema).toMatchObject({ type: 'object', required: [], properties: { from: { type: 'string' }, limit: { type: 'number' } } });
    expect(tools[0]?.inputSchema.properties).not.toHaveProperty('projectId');
  });

  it('runs a query in the project of the request, ignoring a projectId in the arguments', async () => {
    const { operations, contexts } = setup();
    const answer = await operations.runInProject('traces_list', { projectId: 'another', limit: 5 }, CONTEXT);

    expect(textOf(answer)).toMatchObject({ projectId: PROJECT });
    expect(contexts).toEqual([]);
  });

  it('refuses a mutation, an operation outside a project, and a request without a project', async () => {
    const { operations } = setup();

    expect(textOf(await operations.runInProject('runbooks_delete', { id: 'r1' }, CONTEXT)).error).toBe('UNKNOWN_TOOL');
    expect(textOf(await operations.runInProject('auth_me', {}, CONTEXT)).error).toBe('UNKNOWN_TOOL');
    expect(textOf(await operations.runInProject('runbooks_list', {}, { ...CONTEXT, project: undefined })).error).toBe('PROJECT_NOT_FOUND');
  });

  it('answers the issues of an invalid input as a failure', async () => {
    const answer = await setup().operations.runInProject('traces_list', { limit: 'ten' }, CONTEXT);

    expect(answer.isError).toBe(true);
    expect(textOf(answer).error).toBe('BAD_REQUEST');
  });
});

describe('the catalog of descriptions', () => {
  it('describes every operation of the platform the MCP server offers, and nothing else', async () => {
    vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL || 'postgres://unused@localhost/unused');
    vi.stubEnv('CLICKHOUSE_URL', process.env.CLICKHOUSE_URL || 'http://unused.localhost:8123');
    const { createAppRouter } = await import('../../../../../router.js');
    const unused = new Proxy({}, { get: (_target, _key, receiver: unknown) => receiver }) as never;
    const offered = new PlatformOperations(createAppRouter(unused, unused, unused), OPERATION_DESCRIPTIONS, async () => ({}) as Context).paths;

    expect(offered.filter((path) => !OPERATION_DESCRIPTIONS[path])).toEqual([]);
    expect(Object.keys(OPERATION_DESCRIPTIONS).filter((path) => !offered.includes(path))).toEqual([]);
    expect(offered.length).toBeGreaterThan(100);
    vi.unstubAllEnvs();
  });
});
