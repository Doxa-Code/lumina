import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import { CurrentPasswordIncorrectError, UserNotFoundError } from '../../domain/user-errors.js';
import type { ChangePasswordInput } from '../dto/account-dto.js';
import type { Clock } from './clock.js';
import type { PasswordHasher } from './password-hasher.js';
import type { UserChangedMeanwhileError, UserRepository } from './user-repository.js';

export type ChangePasswordError = UserNotFoundError | CurrentPasswordIncorrectError | UserChangedMeanwhileError;

/** The signed-in user replaces their password, proving they know the current one. */
export class ChangePassword {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(input: ChangePasswordInput): Promise<Either<ChangePasswordError, void>> {
    const user = await this.users.findById(input.userId);
    if (!user) return left(new UserNotFoundError());

    if (!(await this.hasher.verify(input.currentPassword, user.passwordHash))) {
      return left(new CurrentPasswordIncorrectError());
    }

    user.changePassword(await this.hasher.hash(input.newPassword), this.clock.now());

    const saved = await this.users.save(user);
    if (isLeft(saved)) return saved;
    return right();
  }
}
