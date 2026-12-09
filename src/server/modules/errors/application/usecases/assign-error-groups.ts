import type { AssignErrorGroupsInput } from '../../../../../shared/error-groups.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { AssigneeNotMemberError, ErrorGroupsNotFoundError } from '../../domain/error-group-errors.js';
import type { ErrorGroupRepository } from './error-group-repository.js';
import type { OrganizationMembers } from './organization-members.js';

/** Assigns error groups to a member of the organization of the project, or leaves them unassigned. */
export class AssignErrorGroups {
  constructor(
    private readonly groups: ErrorGroupRepository,
    private readonly members: OrganizationMembers,
  ) {}

  async execute(
    project: { id: string; organizationId: string },
    input: AssignErrorGroupsInput,
  ): Promise<Either<ErrorGroupsNotFoundError | AssigneeNotMemberError, void>> {
    if (input.assigneeId !== null) {
      const members = await this.members.of(project.organizationId);
      if (!members.some((member) => member.id === input.assigneeId)) return left(new AssigneeNotMemberError());
    }

    const ids = [...new Set(input.groupIds)];
    const found = await this.groups.findByIds(project.id, ids);
    if (found.length !== ids.length) return left(new ErrorGroupsNotFoundError(ids.length - found.length));

    for (const group of found) group.assignTo(input.assigneeId);
    await this.groups.save(found);
    return right();
  }
}
