import { USER_NAME_MAX_LENGTH, updateProfileSchema } from '../../../shared/account-schemas';
import { type Either, left, right } from '../../../shared/either';
import type { ErrorCode } from '../../../shared/error-codes';
import { ERROR_MESSAGES, type ServerError, errorCodeOf } from '../../lib/error-messages';
import { type FieldErrors, validateNewPassword } from '../auth/password-reset-form';

export interface ProfileForm {
  name: string;
  email: string;
  currentPassword: string;
}

export interface ProfileChange {
  name: string;
  email: string;
  currentPassword?: string;
}

export interface PasswordChangeForm {
  currentPassword: string;
  newPassword: string;
  confirmation: string;
}

type ProfileField = 'name' | 'email' | 'currentPassword';
type PasswordChangeField = 'currentPassword' | 'newPassword' | 'confirmation';

/** Whether the typed email is another one than the current, as the server compares them. */
export function emailChanged(typed: string, currentEmail: string): boolean {
  return typed.trim().toLowerCase() !== currentEmail.trim().toLowerCase();
}

/** The profile to send: a new email goes with the current password, which proves the change comes from the user. */
export function validateProfile(form: ProfileForm, currentEmail: string): Either<FieldErrors<ProfileField>, ProfileChange> {
  const errors: FieldErrors<ProfileField> = {};
  const name = form.name.trim();
  const email = form.email.trim();

  if (name.length === 0 || name.length > USER_NAME_MAX_LENGTH) errors.name = ERROR_MESSAGES.USER_NAME_INVALID;
  if (!updateProfileSchema.shape.email.safeParse(email).success) errors.email = ERROR_MESSAGES.EMAIL_INVALID;

  const changesEmail = emailChanged(email, currentEmail);
  if (changesEmail && form.currentPassword.length === 0) {
    errors.currentPassword = 'Enter your current password to change the email.';
  }

  if (Object.keys(errors).length > 0) return left(errors);
  return right(changesEmail ? { name, email, currentPassword: form.currentPassword } : { name, email });
}

/** The passwords to send once the current one is there and the new one follows the policy, typed twice. */
export function validatePasswordChange(
  form: PasswordChangeForm,
): Either<FieldErrors<PasswordChangeField>, { currentPassword: string; newPassword: string }> {
  const newPassword = validateNewPassword(form);
  const errors: FieldErrors<PasswordChangeField> = newPassword.ok ? {} : { ...newPassword.error };

  if (form.currentPassword.length === 0) {
    errors.currentPassword = 'Enter your current password.';
  } else if (!errors.newPassword && form.newPassword === form.currentPassword) {
    errors.newPassword = 'Choose a password different from the current one.';
  }

  if (Object.keys(errors).length > 0) return left(errors);
  return right({ currentPassword: form.currentPassword, newPassword: form.newPassword });
}

const FIELD_OF_ERROR: Partial<Record<ErrorCode, ProfileField>> = {
  USER_NAME_INVALID: 'name',
  EMAIL_INVALID: 'email',
  EMAIL_TAKEN: 'email',
  CURRENT_PASSWORD_INCORRECT: 'currentPassword',
};

/** The error of the server under the field it is about, or null when it is about none (show it above the form). */
export function fieldErrorsOf(error: ServerError | null): FieldErrors<ProfileField> | null {
  const code = error ? errorCodeOf(error) : null;
  const field = code ? FIELD_OF_ERROR[code] : undefined;
  return code && field ? { [field]: ERROR_MESSAGES[code] } : null;
}
