import type { PasswordHasher } from '../../../application/usecases/password-hasher.js';
import { hashPassword } from './password.js';

export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return hashPassword(password);
  }
}
