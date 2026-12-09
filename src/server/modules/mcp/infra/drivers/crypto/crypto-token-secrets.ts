import { createHash, randomBytes } from 'node:crypto';
import type { TokenSecrets } from '../../../application/usecases/mcp-ports.js';

const SECRET_BYTES = 32;

export class CryptoTokenSecrets implements TokenSecrets {
  generate(): string {
    return randomBytes(SECRET_BYTES).toString('base64url');
  }

  hash(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  pkceChallenge(verifier: string): string {
    return createHash('sha256').update(verifier).digest('base64url');
  }
}
