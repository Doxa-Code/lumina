import { describe, expect, it } from 'vitest';
import { compile } from './clickhouse-sql.js';
import { raw } from './clickhouse-sql.js';
import {
  attributeEquals,
  attributeOrNull,
  containing,
  EXCEPTION_EVENT_ATTRIBUTES,
  hasAllAttributes,
  hasAnyAttribute,
  jsonText,
} from './telemetry-conditions.js';

describe('telemetry conditions', () => {
  it('matches an attribute by its text', () => {
    const query = compile(attributeEquals('http.route', '/orders'));

    expect(query.query).toBe('(attribute_values[{p0:String}] = {p1:String})');
    expect(query.params).toEqual({ p0: 'http.route', p1: '/orders' });
  });

  it('also matches a number written another way (1.50 finds 1.5)', () => {
    const query = compile(attributeEquals('price', '1.50'));

    expect(query.query).toBe('(attribute_values[{p0:String}] = {p1:String} OR toFloat64OrNull(attribute_values[{p2:String}]) = {p3:Float64})');
    expect(query.params).toEqual({ p0: 'price', p1: '1.50', p2: 'price', p3: 1.5 });
  });

  it('wants every filter (AND) or, for an end user, any of the keys (OR)', () => {
    expect(compile(hasAllAttributes([{ key: 'a', value: 'x' }, { key: 'b', value: 'y' }])!).query).toBe(
      '((attribute_values[{p0:String}] = {p1:String}) AND (attribute_values[{p2:String}] = {p3:String}))',
    );
    expect(compile(hasAnyAttribute(['enduser.id', 'user.id'], 'ana')).query).toBe(
      '((attribute_values[{p0:String}] = {p1:String}) OR (attribute_values[{p2:String}] = {p3:String}))',
    );
  });

  it('gives no condition without filters', () => {
    expect(hasAllAttributes([])).toBeUndefined();
  });

  it('escapes the wildcards of ILIKE, so 100% looks for a percent sign', () => {
    expect(containing('100%_\\')).toBe('%100\\%\\_\\\\%');
  });

  it('reads a missing attribute as NULL, not as the empty text of the map', () => {
    expect(compile(attributeOrNull('enduser.id'))).toEqual({
      query: 'if(mapContains(attribute_values, {p0:String}), attribute_values[{p1:String}], NULL)',
      params: { p0: 'enduser.id', p1: 'enduser.id' },
    });
  });

  it('reads a key of a JSON object as text: strings unquoted, other values as written, NULL when missing', () => {
    expect(compile(jsonText(raw('attributes'), 'exception.message')).query).toBe(
      "multiIf(JSONType(attributes, 'exception.message') = 'Null', NULL, JSONType(attributes, 'exception.message') = 'String', JSONExtractString(attributes, 'exception.message'), JSONExtractRaw(attributes, 'exception.message'))",
    );
  });

  it('finds the attributes of the first exception event of the span', () => {
    expect(compile(EXCEPTION_EVENT_ATTRIBUTES).query).toContain("arrayFirst(event -> JSONExtractString(event, 'name') = 'exception'");
  });
});
