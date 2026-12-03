import type { Request, Response } from 'express';
import type { Context, ContextProject } from '../../../../../kernel/infra/drivers/trpc/context.js';
import { db } from '../../../../../../infrastructure/database/connection.js';
import { projects, organizationMembers } from '../../../../../../infrastructure/database/schema/index.js';
import { eq, and } from 'drizzle-orm';

export async function createContext({
  req,
  res,
}: {
  req: Request;
  res: Response;
}): Promise<Context> {
  const projectId = req.headers['x-project-id'] as string | undefined;
  let project: ContextProject | undefined;

  if (projectId && req.user) {
    const dbProject = await db.query.projects.findFirst({
      where: eq(projects.id, projectId),
    });

    if (dbProject) {
      // Verify user has access to this project's organization
      const membership = await db.query.organizationMembers.findFirst({
        where: and(
          eq(organizationMembers.organizationId, dbProject.organizationId),
          eq(organizationMembers.userId, req.user.id)
        ),
      });

      if (membership) {
        project = {
          id: dbProject.id,
          organizationId: dbProject.organizationId,
          name: dbProject.name,
          slug: dbProject.slug,
          environment: dbProject.environment,
        };
      }
    }
  }

  return {
    req,
    res,
    user: req.user,
    project,
  };
}
