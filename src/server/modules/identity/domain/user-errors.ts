import { ConflictError, NotFoundError, ValidationError } from '../../../../shared/app-error.js';

export class UserNameInvalidError extends ValidationError<'USER_NAME_INVALID'> {
  constructor(maxLength: number) {
    super('USER_NAME_INVALID', `The name must have from 1 to ${maxLength} characters.`, { maxLength });
  }
}

/** The signed-in user no longer exists, e.g. the account was removed while the session was open. */
export class UserNotFoundError extends NotFoundError<'USER_NOT_FOUND'> {
  constructor() {
    super('USER_NOT_FOUND', 'The user no longer exists.');
  }
}

/** The password given as the current one is not the password of the user. */
export class CurrentPasswordIncorrectError extends ValidationError<'CURRENT_PASSWORD_INCORRECT'> {
  constructor() {
    super('CURRENT_PASSWORD_INCORRECT', 'The current password is not correct.');
  }
}

/** Another user already signs in with this email. */
export class EmailTakenError extends ConflictError<'EMAIL_TAKEN'> {
  constructor() {
    super('EMAIL_TAKEN', 'Another user already has this email.');
  }
}
