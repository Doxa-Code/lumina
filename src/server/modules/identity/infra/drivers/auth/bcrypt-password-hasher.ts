import type { PasswordHasher } from '../../../application/usecases/password-hasher.js';
import { hashPassword, verifyPassword } from './password.js';

export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return hashPassword(password);
  }

  verify(password: string, passwordHash: string): Promise<boolean> {
    return verifyPassword(password, passwordHash);
  }
}
