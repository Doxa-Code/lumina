import { describe, expect, it } from 'vitest';
import type { Runbook } from '../../domain/runbook.js';
import { PinRunbook, RunbooksForErrorGroup, SaveRunbook } from './manage-runbooks.js';
import type { RunbookRepository } from './runbook-ports.js';

const clock = { now: () => new Date('2026-12-08T12:00:00Z') };
const ids = () => {
  let next = 0;
  return { next: () => `r${++next}` };
};

class MemoryRunbooks implements RunbookRepository {
  readonly saved = new Map<string, Runbook>();
  readonly pins = new Set<string>();
  async findById(_projectId: string, id: string) {
    return this.saved.get(id) ?? null;
  }
  async listByProject() {
    return [...this.saved.values()];
  }
  async save(runbook: Runbook) {
    this.saved.set(runbook.id, runbook);
  }
  async delete(_projectId: string, id: string) {
    return this.saved.delete(id);
  }
  async pinnedTo(errorGroupId: string) {
    return [...this.pins].filter((pin) => pin.endsWith(`:${errorGroupId}`)).map((pin) => pin.split(':')[0]!);
  }
  async pin(runbookId: string, errorGroupId: string) {
    this.pins.add(`${runbookId}:${errorGroupId}`);
  }
  async unpin(runbookId: string, errorGroupId: string) {
    this.pins.delete(`${runbookId}:${errorGroupId}`);
  }
}

const errorGroups = { find: async (_projectId: string, id: string) => (id === 'g1' ? { id: 'g1', title: 'Card declined', type: null, services: ['checkout'] } : null) };
const content = (title: string, errorTextPattern: string | null) => ({ title, body: 'Steps', errorTextPattern, serviceName: null });

describe('runbooks of an error group', () => {
  it('shows the pinned runbooks first and then the ones whose rule matches', async () => {
    const runbooks = new MemoryRunbooks();
    const save = new SaveRunbook(runbooks, ids(), clock);
    await save.execute({ projectId: 'p1', content: content('Payments', 'declined') });
    await save.execute({ projectId: 'p1', content: content('Escalation', null) });
    await save.execute({ projectId: 'p1', content: content('Search', 'elastic') });
    await new PinRunbook(runbooks, errorGroups).execute({ projectId: 'p1', runbookId: 'r2', errorGroupId: 'g1', pinned: true });

    const shown = await new RunbooksForErrorGroup(runbooks, errorGroups).execute({ projectId: 'p1', errorGroupId: 'g1' });

    expect(shown.ok && shown.value.map((runbook) => [runbook.title, runbook.reason])).toEqual([
      ['Escalation', 'pinned'],
      ['Payments', 'rule'],
    ]);
  });

  it('answers not found for an error group of another project and for an unknown runbook', async () => {
    const runbooks = new MemoryRunbooks();
    const missingGroup = await new RunbooksForErrorGroup(runbooks, errorGroups).execute({ projectId: 'p1', errorGroupId: 'g9' });
    expect(!missingGroup.ok && missingGroup.error.code).toBe('ERROR_GROUPS_NOT_FOUND');
    const missingRunbook = await new SaveRunbook(runbooks, ids(), clock).execute({ projectId: 'p1', id: 'r9', content: content('x', null) });
    expect(!missingRunbook.ok && missingRunbook.error.code).toBe('RUNBOOK_NOT_FOUND');
  });
});
