import { describe, expect, it } from 'vitest';
import { formatMetricValue } from './metric-value';

describe('formatMetricValue', () => {
  it('shows bytes in the largest unit that keeps the number short', () => {
    expect(formatMetricValue(216006656, 'By')).toBe('206 MB');
    expect(formatMetricValue(1536, 'By')).toBe('1.5 KB');
    expect(formatMetricValue(512, 'By')).toBe('512 B');
    expect(formatMetricValue(3 * 1024 ** 3, 'By')).toBe('3 GB');
  });

  it('shows milliseconds and seconds as durations', () => {
    expect(formatMetricValue(147.75, 'ms')).toBe('147.75ms');
    expect(formatMetricValue(2500, 'ms')).toBe('2.50s');
    expect(formatMetricValue(1.5, 's')).toBe('1.50s');
  });

  it('shortens large plain numbers', () => {
    expect(formatMetricValue(216006656, '1')).toBe('216.01M');
    expect(formatMetricValue(12345, null)).toBe('12.35K');
    expect(formatMetricValue(2_500_000_000, '')).toBe('2.5B');
  });

  it('keeps small numbers with at most two decimals', () => {
    expect(formatMetricValue(147.756, null)).toBe('147.76');
    expect(formatMetricValue(41, null)).toBe('41');
    expect(formatMetricValue(9999, null)).toBe('9,999');
    expect(formatMetricValue(-3.5, null)).toBe('-3.5');
    expect(formatMetricValue(0, 'By')).toBe('0 B');
  });

  it('adds a unit it does not convert after the number', () => {
    expect(formatMetricValue(42, 'requests')).toBe('42 requests');
    expect(formatMetricValue(12, '{connections}')).toBe('12 connections');
  });
});
