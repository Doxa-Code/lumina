import { NotFoundError } from '../../../../../shared/app-error.js';
import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { type InvalidRunbookError, Runbook } from '../../domain/runbook.js';
import type { RunbookForErrorGroup, RunbookOutput, SaveRunbookInput } from '../dto/runbook-dto.js';
import type { RunbookErrorGroups, RunbookRepository } from './runbook-ports.js';

export class RunbookNotFoundError extends NotFoundError<'RUNBOOK_NOT_FOUND'> {
  constructor() {
    super('RUNBOOK_NOT_FOUND', 'The runbook does not exist in this project.');
  }
}

export class RunbookErrorGroupNotFoundError extends NotFoundError<'ERROR_GROUPS_NOT_FOUND'> {
  constructor() {
    super('ERROR_GROUPS_NOT_FOUND', 'The error group does not exist in this project.');
  }
}

export class SaveRunbook {
  constructor(
    private readonly runbooks: RunbookRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: SaveRunbookInput): Promise<Either<InvalidRunbookError | RunbookNotFoundError, RunbookOutput>> {
    const now = this.clock.now();
    const existing = input.id ? await this.runbooks.findById(input.projectId, input.id) : null;
    if (input.id && !existing) return left(new RunbookNotFoundError());
    const runbook = existing ? existing.change(input.content, now) : Runbook.create(this.ids.next(), input.projectId, input.content, now);
    if (isLeft(runbook)) return runbook;
    await this.runbooks.save(runbook.value);
    return right(runbook.value.snapshot());
  }
}

export class DeleteRunbook {
  constructor(private readonly runbooks: RunbookRepository) {}

  async execute(input: { projectId: string; id: string }): Promise<Either<RunbookNotFoundError, void>> {
    return (await this.runbooks.delete(input.projectId, input.id)) ? right(undefined) : left(new RunbookNotFoundError());
  }
}

export class ListRunbooks {
  constructor(private readonly runbooks: RunbookRepository) {}

  async execute(input: { projectId: string }): Promise<RunbookOutput[]> {
    return (await this.runbooks.listByProject(input.projectId)).map((runbook) => runbook.snapshot());
  }
}

/** The runbooks to read with an error group: pinned ones first, then the ones whose rule matches it. */
export class RunbooksForErrorGroup {
  constructor(
    private readonly runbooks: RunbookRepository,
    private readonly errorGroups: RunbookErrorGroups,
  ) {}

  async execute(input: { projectId: string; errorGroupId: string }): Promise<Either<RunbookErrorGroupNotFoundError, RunbookForErrorGroup[]>> {
    const errorGroup = await this.errorGroups.find(input.projectId, input.errorGroupId);
    if (!errorGroup) return left(new RunbookErrorGroupNotFoundError());
    const [all, pinned] = await Promise.all([this.runbooks.listByProject(input.projectId), this.runbooks.pinnedTo(errorGroup.id)]);
    const shown: RunbookForErrorGroup[] = [
      ...all.filter((runbook) => pinned.includes(runbook.id)).map((runbook) => ({ ...runbook.snapshot(), reason: 'pinned' as const })),
      ...all.filter((runbook) => !pinned.includes(runbook.id) && runbook.matches(errorGroup)).map((runbook) => ({ ...runbook.snapshot(), reason: 'rule' as const })),
    ];
    return right(shown);
  }
}

/** Pins a runbook to an error group by hand, or unpins it. */
export class PinRunbook {
  constructor(
    private readonly runbooks: RunbookRepository,
    private readonly errorGroups: RunbookErrorGroups,
  ) {}

  async execute(input: { projectId: string; runbookId: string; errorGroupId: string; pinned: boolean }): Promise<Either<RunbookNotFoundError | RunbookErrorGroupNotFoundError, void>> {
    const [runbook, errorGroup] = await Promise.all([this.runbooks.findById(input.projectId, input.runbookId), this.errorGroups.find(input.projectId, input.errorGroupId)]);
    if (!runbook) return left(new RunbookNotFoundError());
    if (!errorGroup) return left(new RunbookErrorGroupNotFoundError());
    await (input.pinned ? this.runbooks.pin(runbook.id, errorGroup.id) : this.runbooks.unpin(runbook.id, errorGroup.id));
    return right(undefined);
  }
}
