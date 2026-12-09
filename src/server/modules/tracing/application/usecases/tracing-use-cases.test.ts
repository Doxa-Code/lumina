import { describe, expect, it } from 'vitest';
import type { ServiceCallTally } from '../../domain/service-dependency.js';
import type { SpanLog } from '../dto/tracing-dto.js';
import { GetServiceDependencies } from './get-service-dependencies.js';
import { ListSpanLogs, SPAN_LOGS_LIMIT } from './list-span-logs.js';
import type { ServiceCalls } from './service-calls.js';
import type { SpanLogs } from './span-logs.js';

const PROJECT = 'project-1';
const TRACE = 'a'.repeat(32);
const SPAN = 'b'.repeat(16);

function spanLog(index: number): SpanLog {
  return {
    id: `log-${index}`,
    traceId: TRACE,
    spanId: SPAN,
    serviceName: 'shop',
    timestamp: new Date(Date.UTC(2026, 11, 8, 10, 0, index)),
    severityNumber: 9,
    severityText: 'INFO',
    body: `line ${index}`,
    attributes: {},
  };
}

describe('GetServiceDependencies', () => {
  function setup(tallies: ServiceCallTally[]) {
    const asked: unknown[] = [];
    const calls: ServiceCalls = {
      tallies: async (projectId, period) => {
        asked.push({ projectId, period });
        return tallies;
      },
    };
    return { useCase: new GetServiceDependencies(calls), asked };
  }

  it('answers the dependencies between services of the project in the period', async () => {
    const { useCase, asked } = setup([
      { callerService: 'shop', calleeService: 'payments', callCount: 2, errorCount: 1, totalDurationMs: 80 },
      { callerService: 'shop', calleeService: 'shop', callCount: 9, errorCount: 0, totalDurationMs: 10 },
    ]);
    const from = new Date('2026-12-08T10:00:00Z');
    const to = new Date('2026-12-08T11:00:00Z');

    const result = await useCase.execute({ projectId: PROJECT, from, to });

    expect(result.ok && result.value).toEqual([
      { callerService: 'shop', calleeService: 'payments', callCount: 2, errorCount: 1, errorRate: 50, avgDurationMs: 40 },
    ]);
    expect(asked).toEqual([{ projectId: PROJECT, period: { from, to } }]);
  });

  it('refuses an invalid period without reading spans', async () => {
    const { useCase, asked } = setup([]);

    const result = await useCase.execute({
      projectId: PROJECT,
      from: new Date('2026-12-08T11:00:00Z'),
      to: new Date('2026-12-08T10:00:00Z'),
    });

    expect(!result.ok && result.error.code).toBe('SERVICE_MAP_PERIOD_INVALID');
    expect(asked).toEqual([]);
  });
});

describe('ListSpanLogs', () => {
  function setup(stored: SpanLog[]) {
    const asked: unknown[] = [];
    const spanLogs: SpanLogs = {
      of: async (projectId, traceId, spanId, limit) => {
        asked.push({ projectId, traceId, spanId, limit });
        return stored.slice(0, limit);
      },
    };
    return { useCase: new ListSpanLogs(spanLogs), asked };
  }

  it('answers the logs of the span of the project', async () => {
    const { useCase, asked } = setup([spanLog(1), spanLog(2)]);

    const result = await useCase.execute({ projectId: PROJECT, traceId: TRACE, spanId: SPAN });

    expect(result).toEqual({ logs: [spanLog(1), spanLog(2)], truncated: false });
    expect(asked).toEqual([{ projectId: PROJECT, traceId: TRACE, spanId: SPAN, limit: SPAN_LOGS_LIMIT + 1 }]);
  });

  it('shows at most the limit and tells the span had more', async () => {
    const { useCase } = setup(Array.from({ length: SPAN_LOGS_LIMIT + 1 }, (_, index) => spanLog(index)));

    const result = await useCase.execute({ projectId: PROJECT, traceId: TRACE, spanId: SPAN });

    expect(result.logs).toHaveLength(SPAN_LOGS_LIMIT);
    expect(result.truncated).toBe(true);
  });
});
