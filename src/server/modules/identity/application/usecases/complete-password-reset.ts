import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import { type PasswordResetTokenExpiredError, PasswordResetTokenInvalidError } from '../../domain/password-reset-errors.js';
import type { CompletePasswordResetInput } from '../dto/password-reset-dto.js';
import type { Clock } from './clock.js';
import type { PasswordHasher } from './password-hasher.js';
import type { PasswordResetTokens } from './password-reset-tokens.js';
import type { UserRepository } from './user-repository.js';

export class CompletePasswordReset {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: PasswordResetTokens,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: CompletePasswordResetInput,
  ): Promise<Either<PasswordResetTokenInvalidError | PasswordResetTokenExpiredError, void>> {
    const tokenHash = this.tokens.hashOf(input.token);
    const user = await this.users.findByPasswordResetTokenHash(tokenHash);
    if (!user) return left(new PasswordResetTokenInvalidError());

    const newPasswordHash = await this.hasher.hash(input.newPassword);
    const completed = user.completePasswordReset(tokenHash, newPasswordHash, this.clock.now());
    if (isLeft(completed)) return completed;

    // The same token was used at the same time and that use was saved first: this one no longer holds.
    if (isLeft(await this.users.save(user))) return left(new PasswordResetTokenInvalidError());
    return right();
  }
}
