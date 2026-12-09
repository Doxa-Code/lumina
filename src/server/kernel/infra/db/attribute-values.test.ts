import { describe, expect, it } from 'vitest';
import { attributeValuesOf } from './attribute-values.js';

describe('attribute values', () => {
  it('keeps each attribute as text under its key', () => {
    expect(attributeValuesOf({ 'http.route': '/orders', 'http.status_code': 500, retried: true }, {})).toEqual({
      'http.route': '/orders',
      'http.status_code': '500',
      retried: 'true',
    });
  });

  it('reaches nested values by a dotted path, the same key a dotted attribute has', () => {
    expect(attributeValuesOf({ order: { id: 7, customer: { email: 'ana@example.com' } } }, {})).toEqual({
      'order.id': '7',
      'order.customer.email': 'ana@example.com',
    });
  });

  it('writes lists as JSON and leaves out empty values', () => {
    expect(attributeValuesOf({ tags: ['a', 'b'], missing: null }, {})).toEqual({ tags: '["a","b"]' });
  });

  it('adds the resource attributes, and an attribute of the event wins over one of the resource', () => {
    expect(attributeValuesOf({ 'service.name': 'checkout' }, { 'service.name': 'shop', 'host.name': 'web-1' })).toEqual({
      'service.name': 'checkout',
      'host.name': 'web-1',
    });
  });

  it('reads anything that is not an object as no attributes', () => {
    expect(attributeValuesOf(null, 'text')).toEqual({});
  });
});
