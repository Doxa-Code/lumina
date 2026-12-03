import { ExternalServiceError } from '../../../../../shared/app-error.js';
import type { Either } from '../../../../../shared/either.js';

export class PasswordResetEmailNotSentError extends ExternalServiceError<'PASSWORD_RESET_EMAIL_NOT_SENT'> {
  constructor() {
    super('PASSWORD_RESET_EMAIL_NOT_SENT', 'The password reset email could not be sent.');
  }
}

export interface PasswordResetEmail {
  to: string;
  recipientName: string;
  token: string;
}

export interface PasswordResetMailer {
  send(email: PasswordResetEmail): Promise<Either<PasswordResetEmailNotSentError, void>>;
}
