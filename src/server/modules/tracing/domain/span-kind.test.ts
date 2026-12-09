import { describe, expect, it } from 'vitest';
import { spanKindOfOtlp } from './span-kind';

describe('spanKindOfOtlp', () => {
  it('reads the OTLP numbers, which start at 1 for INTERNAL', () => {
    expect([1, 2, 3, 4, 5].map(spanKindOfOtlp)).toEqual(['INTERNAL', 'SERVER', 'CLIENT', 'PRODUCER', 'CONSUMER']);
  });

  it('reads an unspecified, absent or unknown kind as INTERNAL', () => {
    expect([0, undefined, 6, -1, 'SPAN_KIND_SERVER'].map(spanKindOfOtlp)).toEqual([
      'INTERNAL',
      'INTERNAL',
      'INTERNAL',
      'INTERNAL',
      'INTERNAL',
    ]);
  });
});
