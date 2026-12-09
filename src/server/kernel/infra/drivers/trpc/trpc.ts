import { type AnyProcedure, initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import type { Context } from './context.js';
import { appErrorOf } from './to-transport-error.js';

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return { ...shape, data: { ...shape.data, appError: appErrorOf(error) } };
  },
});

export const router = t.router;
/** Calls procedures from the server itself, as a given context: how the MCP server runs the platform operations. */
export const createCallerFactory = t.createCallerFactory;
/** Joins routers that share a namespace, e.g. a module's procedures and the older ones still serving the same screens. */
export const mergeRouters = t.mergeRouters;
export const publicProcedure = t.procedure;
export const middleware = t.middleware;

const isAuthenticated = middleware(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'You must be logged in to access this resource',
    });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

// Piped after isAuthenticated, so a project procedure keeps the user it narrowed.
const hasProject = isAuthenticated.unstable_pipe(async ({ ctx, next }) => {
  if (!ctx.project) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Project not specified',
    });
  }
  return next({
    ctx: {
      ...ctx,
      project: ctx.project,
    },
  });
});

export const protectedProcedure = t.procedure.use(isAuthenticated);
export const projectProcedure = t.procedure.use(hasProject);

/** What a procedure needs from its caller: nothing, a signed-in user, or a signed-in user and a project of theirs. */
export type ProcedureAccess = 'public' | 'user' | 'project';

/** Read from the middlewares the procedure was built with (they are on its definition at runtime, not in its type). */
export function procedureAccess(procedure: AnyProcedure): ProcedureAccess {
  const middlewares = (procedure._def as { middlewares?: readonly unknown[] }).middlewares ?? [];
  const uses = (builder: { _middlewares: readonly unknown[] }) => builder._middlewares.every((step) => middlewares.includes(step));
  if (uses(hasProject)) return 'project';
  return uses(isAuthenticated) ? 'user' : 'public';
}
