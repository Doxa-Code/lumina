import { ForbiddenError, NotFoundError, ValidationError } from '../../../../shared/app-error.js';
import { DASHBOARD_NAME_MAX_LENGTH } from '../../../../shared/dashboard-definition.js';

/** The dashboard does not exist, or it is private to another member: both answer the same, so neither leaks. */
export class DashboardNotFoundError extends NotFoundError<'DASHBOARD_NOT_FOUND'> {
  constructor() {
    super('DASHBOARD_NOT_FOUND', 'Dashboard not found.');
  }
}

export class WidgetNotFoundError extends NotFoundError<'WIDGET_NOT_FOUND'> {
  constructor() {
    super('WIDGET_NOT_FOUND', 'Widget not found on the dashboard.');
  }
}

export class DashboardNameInvalidError extends ValidationError<'DASHBOARD_NAME_INVALID'> {
  constructor() {
    super('DASHBOARD_NAME_INVALID', `A dashboard name has 1 to ${DASHBOARD_NAME_MAX_LENGTH} characters.`, {
      max: DASHBOARD_NAME_MAX_LENGTH,
    });
  }
}

export class WidgetQueryRequiredError extends ValidationError<'WIDGET_QUERY_REQUIRED'> {
  constructor() {
    super('WIDGET_QUERY_REQUIRED', 'A query widget needs a query.');
  }
}

export class DashboardOwnerOnlyError extends ForbiddenError<'DASHBOARD_OWNER_ONLY'> {
  constructor() {
    super('DASHBOARD_OWNER_ONLY', 'Only the owner of a dashboard changes who sees it.');
  }
}
