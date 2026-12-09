import type { MergeErrorGroupsInput } from '../../../../../shared/error-groups.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { ErrorGroupsNotFoundError } from '../../domain/error-group-errors.js';
import type { ErrorGroupRepository } from './error-group-repository.js';

/** Merges error groups into one of them: the target takes their occurrences, the others go away. */
export class MergeErrorGroups {
  constructor(private readonly groups: ErrorGroupRepository) {}

  async execute(projectId: string, input: MergeErrorGroupsInput): Promise<Either<ErrorGroupsNotFoundError, void>> {
    const ids = [...new Set([input.targetId, ...input.groupIds])];
    const found = await this.groups.findByIds(projectId, ids);
    const target = found.find((group) => group.id === input.targetId);
    if (!target || found.length !== ids.length) return left(new ErrorGroupsNotFoundError(ids.length - found.length));

    const absorbed = found.filter((group) => group !== target);
    target.absorb(absorbed);
    // Removed first: if saving the target then fails, the next sync opens the absorbed groups again from their
    // occurrences, instead of two groups claiming the same fingerprints.
    await this.groups.remove(projectId, absorbed.map((group) => group.id));
    await this.groups.save([target]);
    return right();
  }
}
