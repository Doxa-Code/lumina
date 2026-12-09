import { describe, expect, it } from 'vitest';
import { attributeFilterCandidates, attributeFiltersSchema, formatAttributeFilter, parseAttributeFilter } from './attribute-filter';

describe('parseAttributeFilter', () => {
  it('reads key=value, trimming both sides', () => {
    const parsed = parseAttributeFilter(' enduser.id = ada-42 ');

    expect(parsed).toEqual({ ok: true, value: { key: 'enduser.id', value: 'ada-42' } });
  });

  it('keeps an = inside the value', () => {
    const parsed = parseAttributeFilter('http.url=https://shop.test/?a=1');

    expect(parsed.ok && parsed.value).toEqual({ key: 'http.url', value: 'https://shop.test/?a=1' });
  });

  it.each(['enduser.id', '=ada', 'enduser.id=', 'bad key=1', `${'k'.repeat(129)}=1`, `k=${'v'.repeat(501)}`])(
    'refuses %s',
    (text) => {
      const parsed = parseAttributeFilter(text);

      expect(parsed.ok).toBe(false);
      expect(!parsed.ok && parsed.error.code).toBe('ATTRIBUTE_FILTER_INVALID');
    },
  );
});

describe('attribute filter matching values', () => {
  it('formats back to key=value', () => {
    expect(formatAttributeFilter({ key: 'user.email', value: 'ada@shop.test' })).toBe('user.email=ada@shop.test');
  });
});

describe('attributeFilterCandidates', () => {
  it('matches a numeric value stored as a number or as text', () => {
    expect(attributeFilterCandidates({ key: 'http.status_code', value: '500' })).toEqual(['500', 500]);
  });

  it('matches true and false stored as booleans or as text', () => {
    expect(attributeFilterCandidates({ key: 'cache.hit', value: 'true' })).toEqual(['true', true]);
  });

  it('matches any other value as text only', () => {
    expect(attributeFilterCandidates({ key: 'enduser.id', value: 'ada-42' })).toEqual(['ada-42']);
  });
});

describe('attributeFiltersSchema', () => {
  it('reads up to 10 filters written key=value', () => {
    expect(attributeFiltersSchema.parse(['enduser.id=42', 'http.route=/cart'])).toEqual([
      { key: 'enduser.id', value: '42' },
      { key: 'http.route', value: '/cart' },
    ]);
    expect(attributeFiltersSchema.parse(undefined)).toEqual([]);
  });

  it('refuses a filter that is not key=value, and more than 10', () => {
    expect(attributeFiltersSchema.safeParse(['enduser.id']).success).toBe(false);
    expect(attributeFiltersSchema.safeParse(Array.from({ length: 11 }, (_, index) => `k${index}=v`)).success).toBe(false);
  });
});
