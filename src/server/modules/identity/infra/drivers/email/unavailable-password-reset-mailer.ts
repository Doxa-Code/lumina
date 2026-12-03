import { type Either, left } from '../../../../../../shared/either.js';
import { PasswordResetEmailNotSentError, type PasswordResetMailer } from '../../../application/usecases/password-reset-mailer.js';

/** For production without email settings: nothing is sent and the link is never written anywhere. */
export class UnavailablePasswordResetMailer implements PasswordResetMailer {
  constructor(private readonly reportFailure: (reason: string) => void) {}

  async send(): Promise<Either<PasswordResetEmailNotSentError, void>> {
    this.reportFailure('APP_URL, RESEND_API_KEY and RESEND_FROM_EMAIL are not all set');
    return left(new PasswordResetEmailNotSentError());
  }
}
