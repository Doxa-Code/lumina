import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';

export interface UserRepository {
  findByEmail(email: Email): Promise<User | null>;
  /** The user whose pending password reset was requested with the token of this hash. */
  findByPasswordResetTokenHash(tokenHash: string): Promise<User | null>;
  /** Stores the user as it is now: a new user is added; for a found one, what changed since it was found is written. */
  save(user: User): Promise<void>;
}
