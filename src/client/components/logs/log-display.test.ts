import { describe, expect, it } from 'vitest';
import { flattenAttributes, levelOf } from './log-display';

describe('levelOf', () => {
  it('names the level of a severity number and picks its tone', () => {
    expect(levelOf(3)).toEqual({ name: 'trace', tone: 'neutral' });
    expect(levelOf(9)).toEqual({ name: 'info', tone: 'info' });
    expect(levelOf(13)).toEqual({ name: 'warn', tone: 'warning' });
    expect(levelOf(17)).toEqual({ name: 'error', tone: 'danger' });
    expect(levelOf(24)).toEqual({ name: 'fatal', tone: 'danger' });
  });
});

describe('flattenAttributes', () => {
  it('lists nested values by path, so each one can become a filter', () => {
    expect(flattenAttributes({ 'http.route': '/cart', order: { id: 7, items: [1, 2] }, ok: true, none: null })).toEqual([
      { key: 'http.route', value: '/cart', text: '/cart' },
      { key: 'order.id', value: 7, text: '7' },
      { key: 'order.items', value: [1, 2], text: '[1,2]' },
      { key: 'ok', value: true, text: 'true' },
      { key: 'none', value: null, text: 'null' },
    ]);
  });
});
