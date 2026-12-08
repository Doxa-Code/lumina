import { type Either, left, right } from '../../../../../../shared/either.js';
import { passwordResetLink } from '../../../../../../shared/password-reset-link.js';
import {
  type PasswordResetEmail,
  PasswordResetEmailNotSentError,
  type PasswordResetMailer,
} from '../../../application/usecases/password-reset-mailer.js';
import { renderPasswordResetEmail } from './password-reset-email.js';

/** The part of the Resend SDK this adapter needs (`new Resend(apiKey).emails`). */
export interface ResendEmails {
  send(payload: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ error: { message: string } | null }>;
}

export class ResendPasswordResetMailer implements PasswordResetMailer {
  /** `reportFailure` receives why Resend did not take the email; never the token. */
  constructor(
    private readonly emails: ResendEmails,
    private readonly fromEmail: string,
    private readonly appUrl: string,
    private readonly reportFailure: (reason: string) => void,
  ) {}

  async send(email: PasswordResetEmail): Promise<Either<PasswordResetEmailNotSentError, void>> {
    const rendered = renderPasswordResetEmail(email.recipientName, passwordResetLink(this.appUrl, email.token));
    try {
      const { error } = await this.emails.send({ from: this.sender(), to: email.to, ...rendered });
      return error ? this.notSent(error.message) : right();
    } catch (cause) {
      return this.notSent(cause instanceof Error ? cause.message : String(cause));
    }
  }

  /** RESEND_FROM_EMAIL may already carry the name of the sender (`Name <address>`); a bare address is sent as Tracklime. */
  private sender(): string {
    return this.fromEmail.includes('<') ? this.fromEmail : `Tracklime <${this.fromEmail}>`;
  }

  private notSent(reason: string): Either<PasswordResetEmailNotSentError, void> {
    this.reportFailure(reason);
    return left(new PasswordResetEmailNotSentError());
  }
}
