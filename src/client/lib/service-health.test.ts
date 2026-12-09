import { describe, expect, it } from 'vitest';
import { errorRateOf, healthOf, needsAttention, rankByErrorRate } from './service-health';

describe('errorRateOf', () => {
  it('is the share of spans with an error, in percent', () => {
    expect(errorRateOf({ errorCount: 3, spanCount: 200 })).toBe(1.5);
  });

  it('is zero when nothing was received', () => {
    expect(errorRateOf({ errorCount: 0, spanCount: 0 })).toBe(0);
  });
});

describe('healthOf', () => {
  it('is healthy with no errors', () => {
    expect(healthOf(0)).toEqual({ label: 'Healthy', tone: 'success' });
  });

  it('is good up to 1%', () => {
    expect(healthOf(0.23)).toEqual({ label: 'Good', tone: 'success' });
    expect(healthOf(1)).toEqual({ label: 'Good', tone: 'success' });
  });

  it('is degraded above 1% and up to 5%', () => {
    expect(healthOf(1.01)).toEqual({ label: 'Degraded', tone: 'warning' });
    expect(healthOf(5)).toEqual({ label: 'Degraded', tone: 'warning' });
  });

  it('is unhealthy above 5%', () => {
    expect(healthOf(5.01)).toEqual({ label: 'Unhealthy', tone: 'destructive' });
  });
});

describe('needsAttention', () => {
  it('flags only services above 1%, worst first', () => {
    const services = [
      { serviceName: 'a', errorCount: 1, spanCount: 100 },
      { serviceName: 'b', errorCount: 10, spanCount: 100 },
      { serviceName: 'c', errorCount: 3, spanCount: 100 },
    ];

    expect(needsAttention(services).map((s) => s.serviceName)).toEqual(['b', 'c']);
  });
});

describe('rankByErrorRate', () => {
  it('orders from the highest error rate without changing the input', () => {
    const services = [
      { serviceName: 'a', errorCount: 0, spanCount: 10 },
      { serviceName: 'b', errorCount: 5, spanCount: 10 },
    ];

    expect(rankByErrorRate(services).map((s) => s.serviceName)).toEqual(['b', 'a']);
    expect(services[0].serviceName).toBe('a');
  });
});
