import type { ErrorGroupFacts, Runbook } from '../../domain/runbook.js';

export interface RunbookRepository {
  findById(projectId: string, id: string): Promise<Runbook | null>;
  listByProject(projectId: string): Promise<Runbook[]>;
  save(runbook: Runbook): Promise<void>;
  delete(projectId: string, id: string): Promise<boolean>;
  pinnedTo(errorGroupId: string): Promise<string[]>;
  pin(runbookId: string, errorGroupId: string): Promise<void>;
  unpin(runbookId: string, errorGroupId: string): Promise<void>;
}

/** The error groups of the project, as the runbook rules read them. */
export interface RunbookErrorGroups {
  find(projectId: string, errorGroupId: string): Promise<ErrorGroupFacts | null>;
}
