import type { Request, Response } from 'express';
import type { Context, ContextProject } from '../../../../../kernel/infra/drivers/trpc/context.js';
import { db } from '../../../../../../infrastructure/database/connection.js';
import { projects, organizationMembers } from '../../../../../../infrastructure/database/schema/index.js';
import { eq, and } from 'drizzle-orm';
import type { User } from '../../../domain/user.js';

/** Project ids are UUIDs: anything else names no project (and Postgres would refuse to compare it). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The project, if the user is a member of its organization. */
async function projectOf(projectId: string, user: User): Promise<ContextProject | undefined> {
  if (!UUID.test(projectId)) return undefined;
  const dbProject = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
  });
  if (!dbProject) return undefined;

  const membership = await db.query.organizationMembers.findFirst({
    where: and(eq(organizationMembers.organizationId, dbProject.organizationId), eq(organizationMembers.userId, user.id)),
  });
  if (!membership) return undefined;

  return {
    id: dbProject.id,
    organizationId: dbProject.organizationId,
    name: dbProject.name,
    slug: dbProject.slug,
    environment: dbProject.environment,
  };
}

/** The context of a procedure run as a user, in one of their projects: by the web app or by an MCP connection. */
export async function contextFor({
  req,
  res,
  user,
  projectId,
}: {
  req: Request;
  res: Response;
  user: User | undefined;
  projectId: string | null | undefined;
}): Promise<Context> {
  const project = projectId && user ? await projectOf(projectId, user) : undefined;
  return { req, res, user, project };
}

export async function createContext({ req, res }: { req: Request; res: Response }): Promise<Context> {
  return contextFor({ req, res, user: req.user, projectId: req.headers['x-project-id'] as string | undefined });
}
