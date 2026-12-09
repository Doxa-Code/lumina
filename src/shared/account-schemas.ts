import { z } from 'zod';
import { passwordSchema } from './password-policy.js';

/** The longest name a user may have (the size of the column). */
export const USER_NAME_MAX_LENGTH = 255;
const EMAIL_MAX_LENGTH = 255;
/**
 * A password registered before the password policy may be longer than it allows, so the current password is
 * only kept from being absurdly long.
 */
const CURRENT_PASSWORD_MAX_LENGTH = 1024;

const currentPasswordSchema = z.string().min(1).max(CURRENT_PASSWORD_MAX_LENGTH);

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(USER_NAME_MAX_LENGTH),
  email: z.string().trim().max(EMAIL_MAX_LENGTH).email(),
  /** Required only to change the email: whoever holds an open session must not take the account over. */
  currentPassword: currentPasswordSchema.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: currentPasswordSchema,
  newPassword: passwordSchema,
});
