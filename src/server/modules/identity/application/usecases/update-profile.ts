import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import { Email, type InvalidEmailError } from '../../domain/email.js';
import {
  CurrentPasswordIncorrectError,
  EmailTakenError,
  type UserNameInvalidError,
  UserNotFoundError,
} from '../../domain/user-errors.js';
import type { ProfileOutput, UpdateProfileInput } from '../dto/account-dto.js';
import type { Clock } from './clock.js';
import type { PasswordHasher } from './password-hasher.js';
import type { UserChangedMeanwhileError, UserRepository } from './user-repository.js';

export type UpdateProfileError =
  | UserNotFoundError
  | UserNameInvalidError
  | InvalidEmailError
  | CurrentPasswordIncorrectError
  | EmailTakenError
  | UserChangedMeanwhileError;

/** The signed-in user renames themselves and changes their email. */
export class UpdateProfile {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(input: UpdateProfileInput): Promise<Either<UpdateProfileError, ProfileOutput>> {
    const user = await this.users.findById(input.userId);
    if (!user) return left(new UserNotFoundError());

    const email = Email.create(input.email);
    if (isLeft(email)) return email;

    const now = this.clock.now();
    const renamed = user.rename(input.name, now);
    if (isLeft(renamed)) return renamed;

    if (!email.value.equals(user.email)) {
      // The email is where a password reset goes: changing it takes the password, not just an open session.
      const knowsPassword =
        input.currentPassword !== undefined && (await this.hasher.verify(input.currentPassword, user.passwordHash));
      if (!knowsPassword) return left(new CurrentPasswordIncorrectError());

      const owner = await this.users.findByEmail(email.value);
      if (owner && owner.id !== user.id) return left(new EmailTakenError());

      user.changeEmail(email.value, now);
    }

    const saved = await this.users.save(user);
    if (isLeft(saved)) return saved;

    return right({ id: user.id, name: user.name, email: user.email.value, avatarUrl: user.avatarUrl ?? null });
  }
}
