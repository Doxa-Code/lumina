import { describe, expect, it } from 'vitest';
import { retentionCutoff } from './data-retention.js';

describe('data retention', () => {
  it('keeps the telemetry of the last retention days and lets go of anything before', () => {
    expect(retentionCutoff(new Date('2026-12-09T03:30:00Z'), 30)).toEqual(new Date('2026-11-09T03:30:00Z'));
  });
});
