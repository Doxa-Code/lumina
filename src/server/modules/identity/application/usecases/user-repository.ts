import { ConflictError } from '../../../../../shared/app-error.js';
import type { Either } from '../../../../../shared/either.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';

/** Someone else saved a change to what this user changed, after it was found: nothing was saved. */
export class UserChangedMeanwhileError extends ConflictError<'USER_CHANGED_MEANWHILE'> {
  constructor() {
    super('USER_CHANGED_MEANWHILE', 'The user was changed by someone else since it was found.');
  }
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  /** The user whose pending password reset was requested with the token of this hash. */
  findByPasswordResetTokenHash(tokenHash: string): Promise<User | null>;
  /**
   * Stores the user as it is now. A new user is added. For a found one, only what changed since it was found is
   * written, and only if nobody saved a change to the same columns meanwhile.
   */
  save(user: User): Promise<Either<UserChangedMeanwhileError, void>>;
}
