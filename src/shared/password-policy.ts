import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignores what comes after 72 bytes, so a longer password would not be checked to the end. */
export const PASSWORD_MAX_LENGTH = 72;

export const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);
