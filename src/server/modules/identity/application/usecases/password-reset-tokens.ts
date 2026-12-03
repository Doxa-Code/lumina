export interface IssuedPasswordResetToken {
  /** Goes to the user by email and is never stored. */
  token: string;
  /** What is stored to recognize the token later. */
  tokenHash: string;
}

export interface PasswordResetTokens {
  /** A new token that cannot be guessed, with its hash. */
  issue(): IssuedPasswordResetToken;
  hashOf(token: string): string;
}
