import { type Either, left, right } from '../../../shared/either';
import type { ErrorCode } from '../../../shared/error-codes';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, passwordSchema } from '../../../shared/password-policy';
import { requestPasswordResetSchema } from '../../../shared/password-reset-schemas';
import { ERROR_MESSAGES, type ServerError, errorCodeOf } from '../../lib/error-messages';

/** What is wrong with each field of a form, in words for the user. */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export interface PasswordResetRequestForm {
  email: string;
}

export interface NewPasswordForm {
  newPassword: string;
  confirmation: string;
}

/** Checks the form with the schema the server uses, so the mistake shows up before anything is sent. */
export function validatePasswordResetRequest(
  form: PasswordResetRequestForm,
): Either<FieldErrors<'email'>, PasswordResetRequestForm> {
  const request = requestPasswordResetSchema.safeParse(form);
  return request.success ? right(request.data) : left({ email: ERROR_MESSAGES.EMAIL_INVALID });
}

/** Returns the new password once it follows the password policy and was typed the same way twice. */
export function validateNewPassword(form: NewPasswordForm): Either<FieldErrors<'newPassword' | 'confirmation'>, string> {
  const errors: FieldErrors<'newPassword' | 'confirmation'> = {};

  const password = passwordSchema.safeParse(form.newPassword);
  if (!password.success) {
    const tooLong = password.error.issues.some((issue) => issue.code === 'too_big');
    errors.newPassword = tooLong
      ? `Use at most ${PASSWORD_MAX_LENGTH} characters.`
      : `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (form.confirmation !== form.newPassword) {
    errors.confirmation = 'The passwords do not match.';
  }

  return Object.keys(errors).length > 0 ? left(errors) : right(form.newPassword);
}

const LINK_REJECTED_CODES: readonly ErrorCode[] = ['PASSWORD_RESET_TOKEN_INVALID', 'PASSWORD_RESET_TOKEN_EXPIRED'];

/** The link itself is the problem: sending the form again cannot work, only a new link can. */
export function linkWasRejected(error: ServerError | null): boolean {
  const code = error ? errorCodeOf(error) : null;
  return code !== null && LINK_REJECTED_CODES.includes(code);
}
