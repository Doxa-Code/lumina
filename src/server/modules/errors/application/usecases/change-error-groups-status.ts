import type { ChangeErrorGroupsStatusInput } from '../../../../../shared/error-groups.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { ErrorGroupsNotFoundError } from '../../domain/error-group-errors.js';
import type { ErrorGroupRepository } from './error-group-repository.js';

/** Resolves, ignores or reopens error groups, all of them or none. */
export class ChangeErrorGroupsStatus {
  constructor(private readonly groups: ErrorGroupRepository) {}

  async execute(projectId: string, input: ChangeErrorGroupsStatusInput): Promise<Either<ErrorGroupsNotFoundError, void>> {
    const ids = [...new Set(input.groupIds)];
    const found = await this.groups.findByIds(projectId, ids);
    if (found.length !== ids.length) return left(new ErrorGroupsNotFoundError(ids.length - found.length));

    for (const group of found) group.changeStatus(input.status);
    await this.groups.save(found);
    return right();
  }
}
