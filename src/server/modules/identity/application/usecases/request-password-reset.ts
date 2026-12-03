import { type Either, isLeft, right } from '../../../../../shared/either.js';
import { Email, type InvalidEmailError } from '../../domain/email.js';
import type { User } from '../../domain/user.js';
import type { RequestPasswordResetInput } from '../dto/password-reset-dto.js';
import type { Clock } from './clock.js';
import type { PasswordResetMailer } from './password-reset-mailer.js';
import type { PasswordResetTokens } from './password-reset-tokens.js';
import type { UserRepository } from './user-repository.js';

export class RequestPasswordReset {
  /** `reportFailure` receives what went wrong after the answer was given; never the token. */
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: PasswordResetTokens,
    private readonly mailer: PasswordResetMailer,
    private readonly clock: Clock,
    private readonly reportFailure: (failure: unknown) => void,
  ) {}

  /**
   * Answers the same whether or not a user has the email, and whether or not the email went out, so the answer
   * never tells who has an account. It also answers right after finding the user: storing the reset and sending
   * the email happen afterwards, so the answer takes as long with or without an account. The mailer reports a
   * failure to send in the server log.
   */
  async execute(input: RequestPasswordResetInput): Promise<Either<InvalidEmailError, void>> {
    const email = Email.create(input.email);
    if (isLeft(email)) return email;

    const user = await this.users.findByEmail(email.value);
    if (user) {
      this.startReset(user).catch(this.reportFailure);
    }
    return right();
  }

  private async startReset(user: User): Promise<void> {
    const issued = this.tokens.issue();
    const requested = user.requestPasswordReset(issued.tokenHash, this.clock.now());
    // Requested moments ago: the email already sent is still good, so nothing else is sent.
    if (isLeft(requested)) return;
    // Another request for the same user was saved first: its email goes out, this one is dropped.
    if (isLeft(await this.users.save(user))) return;

    const sent = await this.mailer.send({ to: user.email.value, recipientName: user.name, token: issued.token });
    if (isLeft(sent)) {
      // Nobody received the token: without this, the cooldown would block the next attempt for nothing.
      user.withdrawPasswordReset(this.clock.now());
      await this.users.save(user);
    }
  }
}
