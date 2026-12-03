import { createHash, randomBytes } from 'node:crypto';
import type { IssuedPasswordResetToken, PasswordResetTokens } from '../../../application/usecases/password-reset-tokens.js';

const TOKEN_BYTES = 32;

export class CryptoPasswordResetTokens implements PasswordResetTokens {
  issue(): IssuedPasswordResetToken {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    return { token, tokenHash: this.hashOf(token) };
  }

  /** A plain SHA-256 is enough here: the token is 256 random bits, not a password someone could guess. */
  hashOf(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
