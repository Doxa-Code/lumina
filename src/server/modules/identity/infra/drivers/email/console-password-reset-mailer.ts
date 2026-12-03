import { type Either, right } from '../../../../../../shared/either.js';
import { passwordResetLink } from '../../../../../../shared/password-reset-link.js';
import type {
  PasswordResetEmail,
  PasswordResetEmailNotSentError,
  PasswordResetMailer,
} from '../../../application/usecases/password-reset-mailer.js';

/** For development without email settings: the link goes to the server log. Never used in production. */
export class ConsolePasswordResetMailer implements PasswordResetMailer {
  constructor(
    private readonly appUrl: string,
    private readonly write: (line: string) => void,
  ) {}

  async send(email: PasswordResetEmail): Promise<Either<PasswordResetEmailNotSentError, void>> {
    const link = passwordResetLink(this.appUrl, email.token);
    this.write(`Password reset link for ${email.to} (email settings are not set, so no email was sent): ${link}`);
    return right();
  }
}
