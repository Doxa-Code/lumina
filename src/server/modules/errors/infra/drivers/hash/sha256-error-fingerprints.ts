import { createHash } from 'node:crypto';
import type { ErrorFingerprints } from '../../../application/usecases/error-fingerprints.js';
import { type ErrorOccurrence, signatureOf } from '../../../domain/error-occurrence.js';

const FINGERPRINT_LENGTH = 32;

export class Sha256ErrorFingerprints implements ErrorFingerprints {
  of(occurrence: ErrorOccurrence): string {
    return createHash('sha256').update(signatureOf(occurrence)).digest('hex').slice(0, FINGERPRINT_LENGTH);
  }
}
