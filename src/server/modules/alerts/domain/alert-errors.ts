import { NotFoundError, ValidationError } from '../../../../shared/app-error.js';
import type { AlertDataset } from '../../../../shared/alert-definition.js';

/** The query names a field its dataset does not have (or an attribute name with characters an attribute cannot have). */
export class AlertFieldUnknownError extends ValidationError<'ALERT_FIELD_UNKNOWN'> {
  constructor(field: string, dataset: AlertDataset) {
    super('ALERT_FIELD_UNKNOWN', `The field ${field} is not a field of ${dataset}.`, { field, dataset });
  }
}

/** Every calculation but count folds a field, and none was given. */
export class AlertCalculationFieldRequiredError extends ValidationError<'ALERT_CALCULATION_FIELD_REQUIRED'> {
  constructor() {
    super('ALERT_CALCULATION_FIELD_REQUIRED', 'The calculation needs a field.');
  }
}

/** The calculation folds a column that does not hold numbers. */
export class AlertCalculationFieldNotNumericError extends ValidationError<'ALERT_CALCULATION_FIELD_NOT_NUMERIC'> {
  constructor(field: string) {
    super('ALERT_CALCULATION_FIELD_NOT_NUMERIC', `The field ${field} does not hold numbers.`, { field });
  }
}

export class AlertWindowOutOfRangeError extends ValidationError<'ALERT_WINDOW_OUT_OF_RANGE'> {
  constructor(max: number) {
    super('ALERT_WINDOW_OUT_OF_RANGE', `The window must be from 1 to ${max} minutes.`, { max });
  }
}

export class AlertFrequencyOutOfRangeError extends ValidationError<'ALERT_FREQUENCY_OUT_OF_RANGE'> {
  constructor(max: number) {
    super('ALERT_FREQUENCY_OUT_OF_RANGE', `The frequency must be from 1 to ${max} minutes.`, { max });
  }
}

export class AlertNotFoundError extends NotFoundError<'ALERT_NOT_FOUND'> {
  constructor() {
    super('ALERT_NOT_FOUND', 'The alert was not found in the project.');
  }
}

/** Some of the channels the alert should notify are not channels of the project. */
export class NotificationChannelNotFoundError extends NotFoundError<'NOTIFICATION_CHANNEL_NOT_FOUND'> {
  constructor(missing: number) {
    super('NOTIFICATION_CHANNEL_NOT_FOUND', 'Some notification channels were not found in the project.', { missing });
  }
}

/** Everything that makes an alert definition invalid. */
export type AlertDefinitionError =
  | AlertFieldUnknownError
  | AlertCalculationFieldRequiredError
  | AlertCalculationFieldNotNumericError
  | AlertWindowOutOfRangeError
  | AlertFrequencyOutOfRangeError;
