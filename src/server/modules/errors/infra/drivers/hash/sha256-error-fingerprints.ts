import { createHash } from 'node:crypto';
import type { ErrorFingerprints } from '../../../application/usecases/error-fingerprints.js';
import { type ErrorWording, signatureOf } from '../../../domain/error-occurrence.js';

const FINGERPRINT_LENGTH = 32;

export class Sha256ErrorFingerprints implements ErrorFingerprints {
  of(error: ErrorWording): string {
    return createHash('sha256').update(signatureOf(error)).digest('hex').slice(0, FINGERPRINT_LENGTH);
  }
}
