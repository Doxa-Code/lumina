import { describe, expect, it } from 'vitest';
import type { Context } from '../../../../../kernel/infra/drivers/trpc/context.js';
import { type ProjectOperations, PlatformProjectTools } from './platform-project-tools.js';

const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const CONTEXT: Context = {
  req: {} as never,
  res: {} as never,
  user: { id: 'ada', toJSON: () => ({}) },
  project: { id: PROJECT, organizationId: 'o1', name: 'Shop', slug: 'shop', environment: 'production' },
};

const SCHEMA = { type: 'object', properties: { status: { type: 'string' } } };

/** The platform with three project queries; errors_list answers its arguments and the project it ran in. */
const operations: ProjectOperations = {
  projectQueries: () => [
    { name: 'errors_list', description: 'The error groups.', inputSchema: SCHEMA },
    { name: 'helpdesk_integration', description: 'The webhook and its secret.', inputSchema: { type: 'object' } },
    { name: 'assistant_status', description: 'Whether the assistant is on.', inputSchema: { type: 'object' } },
    { name: 'alerts_listChannels', description: 'The channels, with their webhooks.', inputSchema: { type: 'object' } },
    { name: 'browser_recording', description: 'The recording of a session.', inputSchema: { type: 'object' } },
  ],
  runInProject: async (name, args, context) =>
    name === 'errors_list'
      ? { content: [{ text: JSON.stringify({ projectId: context.project?.id, status: args.status ?? null }) }] }
      : { content: [{ text: '{"error":"UNKNOWN_TOOL"}' }], isError: true },
};

describe('PlatformProjectTools', () => {
  it('offers the project queries, except the assistant itself, what shows secrets and the recordings', () => {
    expect(new PlatformProjectTools(operations, CONTEXT).catalog).toEqual([
      { name: 'errors_list', description: 'The error groups.', parameters: SCHEMA },
    ]);
  });

  it('runs a tool in the project of the request and answers its JSON', async () => {
    const result = await new PlatformProjectTools(operations, CONTEXT).run({ id: 'c1', name: 'errors_list', arguments: '{"status":"active"}' });

    expect(result).toEqual({ ok: true, content: JSON.stringify({ projectId: PROJECT, status: 'active' }) });
  });

  it('answers a failure for a tool it does not offer, and for arguments that are not a JSON object', async () => {
    const tools = new PlatformProjectTools(operations, CONTEXT);

    expect(await tools.run({ id: 'c1', name: 'helpdesk_integration', arguments: '{}' })).toMatchObject({ ok: false, content: expect.stringContaining('UNKNOWN_TOOL') });
    expect(await tools.run({ id: 'c2', name: 'errors_list', arguments: '{status' })).toMatchObject({ ok: false, content: expect.stringContaining('ARGUMENTS_INVALID') });
    expect(await tools.run({ id: 'c3', name: 'errors_list', arguments: '[1]' })).toMatchObject({ ok: false, content: expect.stringContaining('ARGUMENTS_INVALID') });
  });

  it('takes empty arguments as no arguments', async () => {
    expect(await new PlatformProjectTools(operations, CONTEXT).run({ id: 'c1', name: 'errors_list', arguments: '' })).toMatchObject({ ok: true });
  });
});
