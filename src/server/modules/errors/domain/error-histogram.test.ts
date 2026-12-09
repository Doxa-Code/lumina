import { describe, expect, it } from 'vitest';
import { hourlyHistogram, percentChange } from './error-histogram.js';

const end = new Date('2026-12-08T12:00:00.000Z');
const hoursBefore = (hours: number) => new Date(end.getTime() - hours * 3_600_000);

describe('hourly histogram', () => {
  it('counts each time in the hour it falls into, oldest hour first', () => {
    const histogram = hourlyHistogram([hoursBefore(0.5), hoursBefore(0.2), hoursBefore(2.5), hoursBefore(23.9)], end, 24);

    expect(histogram).toHaveLength(24);
    expect(histogram[23]).toBe(2);
    expect(histogram[21]).toBe(1);
    expect(histogram[0]).toBe(1);
    expect(histogram.reduce((sum, count) => sum + count, 0)).toBe(4);
  });

  it('leaves out times before the first hour or after the end', () => {
    expect(hourlyHistogram([hoursBefore(24), hoursBefore(30), hoursBefore(-1)], end, 24).every((count) => count === 0)).toBe(true);
  });

  it('counts a time right at the end in the last hour', () => {
    expect(hourlyHistogram([end], end, 24)[23]).toBe(1);
  });
});

describe('percent change', () => {
  it('is how much the current count moved from the previous one, rounded', () => {
    expect(percentChange(111, 100)).toBe(11);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(100, 100)).toBe(0);
    expect(percentChange(2, 3)).toBe(-33);
  });

  it('has no value when there was nothing before', () => {
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(0, 0)).toBeNull();
  });
});
