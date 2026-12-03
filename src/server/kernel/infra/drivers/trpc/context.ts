import type { Request, Response } from 'express';

/** The authenticated user as the transport sees it. The identity module provides the instance. */
export interface ContextUser {
  readonly id: string;
  toJSON(): Record<string, unknown>;
}

export interface ContextProject {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  environment: string;
}

export interface Context {
  req: Request;
  res: Response;
  user?: ContextUser;
  project?: ContextProject;
}
