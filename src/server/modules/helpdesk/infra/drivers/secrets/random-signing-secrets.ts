import { randomBytes } from 'node:crypto';
import type { SigningSecrets } from '../../../application/usecases/helpdesk-ports.js';

/** 32 random bytes, as hex: what the help desk keeps to check the signature. */
export class RandomSigningSecrets implements SigningSecrets {
  next(): string {
    return `whsec_${randomBytes(32).toString('hex')}`;
  }
}
