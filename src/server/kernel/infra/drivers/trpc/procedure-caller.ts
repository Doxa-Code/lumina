import type { AnyRouter } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import type { Context } from './context.js';

export interface ProcedureAnswer {
  status: number;
  /** The value the procedure answered, already deserialized. */
  data: unknown;
  appError: { code: string; kind: string; params: Record<string, unknown> } | null;
}

/** The signed-in member and project that router tests call procedures as. */
export const TEST_MEMBER_CONTEXT = {
  user: { id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01', toJSON: () => ({}) },
  project: { id: '6f1d2c3b-0000-4000-8000-000000000001', organizationId: '5e0c1b2a-0000-4000-8000-000000000001', name: 'Shop', slug: 'shop', environment: 'production' },
} satisfies Partial<Context>;

/**
 * Calls one procedure over HTTP, as the client does (queries by GET, mutations by POST), so a router test
 * covers the input validation and the status of each error.
 */
export async function callProcedure(
  appRouter: AnyRouter,
  path: string,
  input: unknown,
  options: { mutation?: boolean; context?: Partial<Context> } = {},
): Promise<ProcedureAnswer> {
  const serialized = JSON.stringify(superjson.serialize(input));
  const url = new URL(`http://tracklime.test/api/trpc/${path}`);
  if (!options.mutation) url.searchParams.set('input', serialized);
  const response = await fetchRequestHandler({
    endpoint: '/api/trpc',
    req: new Request(url, options.mutation ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: serialized } : { method: 'GET' }),
    router: appRouter,
    createContext: () => ({ req: {} as never, res: {} as never, ...(options.context ?? TEST_MEMBER_CONTEXT) }),
  });
  const body = await response.json();
  const data = body.result?.data !== undefined ? superjson.deserialize(body.result.data) : null;
  return { status: response.status, data, appError: body.error?.json?.data?.appError ?? null };
}
