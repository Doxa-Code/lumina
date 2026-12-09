import type { RunbookContent, RunbookSnapshot } from '../../domain/runbook.js';

export interface SaveRunbookInput {
  projectId: string;
  id?: string;
  content: RunbookContent;
}

export type RunbookOutput = RunbookSnapshot;

/** A runbook shown with an error group, and why: its rule matched, or it was pinned by hand. */
export interface RunbookForErrorGroup extends RunbookSnapshot {
  reason: 'rule' | 'pinned';
}
