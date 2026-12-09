import { describe, expect, it } from 'vitest';
import { LogDropRule, applyDropRules } from './log-drop-rule';
import type { LogRecord } from './log-record';

const createdAt = new Date('2026-12-08T12:00:00Z');

const rule = (kind: 'service' | 'node' | 'field', value: string) => {
  const created = LogDropRule.create({ id: `${kind}-${value}`, projectId: 'p1', kind, value, createdAt });
  if (!created.ok) throw new Error(created.error.code);
  return created.value;
};

const record = (overrides: Partial<LogRecord> = {}): LogRecord => ({
  serviceName: 'checkout',
  serviceNamespace: null,
  traceId: null,
  spanId: null,
  timestamp: createdAt,
  observedTimestamp: createdAt,
  severityNumber: 9,
  severityText: 'INFO',
  body: 'paid',
  attributes: { 'user.id': 42, password: 'x' },
  resourceAttributes: { 'host.name': 'node-1', password: 'y' },
  ...overrides,
});

describe('LogDropRule', () => {
  it('trims the value', () => {
    expect(rule('service', '  checkout  ').value).toBe('checkout');
  });

  it('refuses an empty value or one longer than 255 characters', () => {
    for (const value of ['  ', 'x'.repeat(256)]) {
      const created = LogDropRule.create({ id: 'r', projectId: 'p1', kind: 'service', value, createdAt });
      expect(!created.ok && created.error.code).toBe('LOG_DROP_RULE_INVALID');
    }
  });

  it('refuses a field that is not an attribute key', () => {
    const created = LogDropRule.create({ id: 'r', projectId: 'p1', kind: 'field', value: 'a b', createdAt });
    expect(!created.ok && created.error.code).toBe('LOG_DROP_RULE_INVALID');
  });

  it('is the same as another rule of the same kind and value', () => {
    expect(rule('service', 'checkout').sameAs(rule('service', 'checkout'))).toBe(true);
    expect(rule('service', 'checkout').sameAs(rule('node', 'checkout'))).toBe(false);
  });
});

describe('applyDropRules', () => {
  it('keeps the log as it is without rules', () => {
    expect(applyDropRules(record(), [])).toEqual(record());
  });

  it('drops every log of a service', () => {
    expect(applyDropRules(record(), [rule('service', 'checkout')])).toBeNull();
    expect(applyDropRules(record({ serviceName: 'billing' }), [rule('service', 'checkout')])).not.toBeNull();
  });

  it('drops every log of a node, named by host.name or k8s.node.name', () => {
    expect(applyDropRules(record(), [rule('node', 'node-1')])).toBeNull();
    expect(applyDropRules(record({ resourceAttributes: { 'k8s.node.name': 'node-1' } }), [rule('node', 'node-1')])).toBeNull();
    expect(applyDropRules(record(), [rule('node', 'node-2')])).not.toBeNull();
  });

  it('removes a field from the attributes and the resource attributes', () => {
    const kept = applyDropRules(record(), [rule('field', 'password')]);
    expect(kept?.attributes).toEqual({ 'user.id': 42 });
    expect(kept?.resourceAttributes).toEqual({ 'host.name': 'node-1' });
  });
});
