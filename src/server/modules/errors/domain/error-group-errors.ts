import { BusinessRuleError, NotFoundError } from '../../../../shared/app-error.js';

/** Some of the error groups asked for are not in the project (or no longer exist, merged into another one). */
export class ErrorGroupsNotFoundError extends NotFoundError<'ERROR_GROUPS_NOT_FOUND'> {
  constructor(missing: number) {
    super('ERROR_GROUPS_NOT_FOUND', 'Some error groups were not found in the project.', { missing });
  }
}

/** Error groups are assigned only to members of the organization of the project. */
export class AssigneeNotMemberError extends BusinessRuleError<'ASSIGNEE_NOT_MEMBER'> {
  constructor() {
    super('ASSIGNEE_NOT_MEMBER', 'The assignee is not a member of the organization of the project.');
  }
}
