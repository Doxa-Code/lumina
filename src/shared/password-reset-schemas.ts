import { z } from 'zod';
import { passwordSchema } from './password-policy.js';

const EMAIL_MAX_LENGTH = 255;
/** The server issues tokens of 43 characters; nothing much longer can be one. */
const TOKEN_MAX_LENGTH = 128;

export const requestPasswordResetSchema = z.object({
  email: z.string().trim().max(EMAIL_MAX_LENGTH).email(),
});

export const completePasswordResetSchema = z.object({
  token: z.string().min(1).max(TOKEN_MAX_LENGTH),
  newPassword: passwordSchema,
});
