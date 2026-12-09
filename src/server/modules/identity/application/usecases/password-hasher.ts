export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** Whether the password is the one this hash was made from. */
  verify(password: string, passwordHash: string): Promise<boolean>;
}
