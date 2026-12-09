import { BusinessRuleError, ExternalServiceError, NotFoundError } from '../../../../../shared/app-error.js';

export class HelpdeskNotConfiguredError extends BusinessRuleError<'HELPDESK_NOT_CONFIGURED'> {
  constructor() {
    super('HELPDESK_NOT_CONFIGURED', 'The project has no enabled help desk webhook.');
  }
}

export class HelpdeskUnreachableError extends ExternalServiceError<'HELPDESK_UNREACHABLE'> {
  constructor(reason: string) {
    super('HELPDESK_UNREACHABLE', `The help desk webhook failed: ${reason}`, { reason });
  }
}

export class HelpdeskErrorGroupNotFoundError extends NotFoundError<'ERROR_GROUPS_NOT_FOUND'> {
  constructor() {
    super('ERROR_GROUPS_NOT_FOUND', 'The error group does not exist in this project.');
  }
}
