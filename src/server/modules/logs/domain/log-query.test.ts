import { describe, expect, it } from 'vitest';
import { LogQuery } from './log-query';

const clausesOf = (text: string) => {
  const query = LogQuery.parse(text);
  if (!query.ok) throw new Error(`expected a valid query, got ${query.error.params.reason}`);
  return query.value.clauses;
};

const reasonOf = (text: string) => {
  const query = LogQuery.parse(text);
  return query.ok ? null : query.error.params.reason;
};

describe('LogQuery', () => {
  it('is empty for blank text', () => {
    expect(clausesOf('   ')).toEqual([]);
  });

  it('takes bare words as text the message contains', () => {
    expect(clausesOf('payment declined')).toEqual([
      { kind: 'text', text: 'payment', negated: false },
      { kind: 'text', text: 'declined', negated: false },
    ]);
  });

  it('takes a quoted phrase as one text, with escaped quotes', () => {
    expect(clausesOf('"card \\"visa\\" declined"')).toEqual([{ kind: 'text', text: 'card "visa" declined', negated: false }]);
  });

  it('takes /pattern/ as a regular expression over the message', () => {
    expect(clausesOf('/timeout after \\d+ms/')).toEqual([{ kind: 'regex', pattern: 'timeout after \\d+ms', negated: false }]);
  });

  it('keeps an escaped slash inside a regular expression', () => {
    expect(clausesOf('/api\\/v1/')).toEqual([{ kind: 'regex', pattern: 'api\\/v1', negated: false }]);
  });

  it('takes a slash without a closing slash as text, so paths are found as written', () => {
    expect(clausesOf('/checkout http.route:/api/orders')).toEqual([
      { kind: 'text', text: '/checkout', negated: false },
      { kind: 'comparison', field: { kind: 'attribute', key: 'http.route' }, operator: '=', value: '/api/orders', negated: false },
    ]);
  });

  it('ends a regular expression at a slash followed by a space or the end', () => {
    expect(clausesOf('/GET \\/api/ x')).toEqual([
      { kind: 'regex', pattern: 'GET \\/api', negated: false },
      { kind: 'text', text: 'x', negated: false },
    ]);
  });

  it('negates a clause written with a leading minus', () => {
    expect(clausesOf('-healthcheck -/^GET/')).toEqual([
      { kind: 'text', text: 'healthcheck', negated: true },
      { kind: 'regex', pattern: '^GET', negated: true },
    ]);
  });

  it('keeps a lone minus as text', () => {
    expect(clausesOf('a - b')).toEqual([
      { kind: 'text', text: 'a', negated: false },
      { kind: 'text', text: '-', negated: false },
      { kind: 'text', text: 'b', negated: false },
    ]);
  });

  it('reads key:value and key=value as an attribute equal to the value', () => {
    const expected = { kind: 'comparison', field: { kind: 'attribute', key: 'http.route' }, operator: '=', value: '/checkout', negated: false };
    expect(clausesOf('http.route:/checkout')).toEqual([expected]);
    expect(clausesOf('http.route=/checkout')).toEqual([expected]);
  });

  it('reads the numeric comparisons and !=', () => {
    expect(clausesOf('http.status_code>=500 duration<1.5 user.id!=42')).toEqual([
      { kind: 'comparison', field: { kind: 'attribute', key: 'http.status_code' }, operator: '>=', value: '500', negated: false },
      { kind: 'comparison', field: { kind: 'attribute', key: 'duration' }, operator: '<', value: '1.5', negated: false },
      { kind: 'comparison', field: { kind: 'attribute', key: 'user.id' }, operator: '!=', value: '42', negated: false },
    ]);
  });

  it('takes a quoted value with spaces', () => {
    expect(clausesOf('error.message:"card declined"')).toEqual([
      { kind: 'comparison', field: { kind: 'attribute', key: 'error.message' }, operator: '=', value: 'card declined', negated: false },
    ]);
  });

  it('matches a field against a regular expression', () => {
    expect(clausesOf('user.email:/@acme\\.com$/ -http.route=/^\\/health/')).toEqual([
      { kind: 'field-regex', field: { kind: 'attribute', key: 'user.email' }, pattern: '@acme\\.com$', negated: false },
      { kind: 'field-regex', field: { kind: 'attribute', key: 'http.route' }, pattern: '^\\/health', negated: true },
    ]);
  });

  it('reads field:* as the field exists and field!=* as it is missing', () => {
    expect(clausesOf('user.id:* error.type!=*')).toEqual([
      { kind: 'exists', field: { kind: 'attribute', key: 'user.id' }, negated: false },
      { kind: 'exists', field: { kind: 'attribute', key: 'error.type' }, negated: true },
    ]);
  });

  it('knows the log fields by name', () => {
    expect(clausesOf('service:checkout trace_id:abc span_id:def message:"paid"')).toEqual([
      { kind: 'comparison', field: { kind: 'service' }, operator: '=', value: 'checkout', negated: false },
      { kind: 'comparison', field: { kind: 'trace-id' }, operator: '=', value: 'abc', negated: false },
      { kind: 'comparison', field: { kind: 'span-id' }, operator: '=', value: 'def', negated: false },
      { kind: 'comparison', field: { kind: 'message' }, operator: '=', value: 'paid', negated: false },
    ]);
  });

  it('reads @key always as an attribute, even with the name of a log field', () => {
    expect(clausesOf('@service:billing')).toEqual([
      { kind: 'comparison', field: { kind: 'attribute', key: 'service' }, operator: '=', value: 'billing', negated: false },
    ]);
  });

  describe('severity', () => {
    it('turns a level into its range of severity numbers', () => {
      expect(clausesOf('level:error')).toEqual([{ kind: 'severity', min: 17, max: 20, negated: false }]);
      expect(clausesOf('severity:WARN')).toEqual([{ kind: 'severity', min: 13, max: 16, negated: false }]);
    });

    it('compares levels as ranges', () => {
      expect(clausesOf('level>=warn')).toEqual([{ kind: 'severity', min: 13, max: 24, negated: false }]);
      expect(clausesOf('level>info')).toEqual([{ kind: 'severity', min: 13, max: 24, negated: false }]);
      expect(clausesOf('level<warn')).toEqual([{ kind: 'severity', min: 1, max: 12, negated: false }]);
      expect(clausesOf('level<=info')).toEqual([{ kind: 'severity', min: 1, max: 12, negated: false }]);
      expect(clausesOf('level!=debug')).toEqual([{ kind: 'severity', min: 5, max: 8, negated: true }]);
    });

    it('accepts a severity number', () => {
      expect(clausesOf('level>=17')).toEqual([{ kind: 'severity', min: 17, max: 24, negated: false }]);
    });

    it('refuses an unknown level', () => {
      expect(reasonOf('level:loud')).toBe('severity-unknown');
      expect(reasonOf('level:30')).toBe('severity-unknown');
    });
  });

  describe('refuses', () => {
    it('an unterminated quote', () => {
      expect(reasonOf('"card declined')).toBe('quote-unterminated');
    });

    it('an invalid regular expression', () => {
      expect(reasonOf('/time(out/')).toBe('regex-invalid');
    });

    it('a comparison without a value', () => {
      expect(reasonOf('user.id:')).toBe('value-missing');
    });

    it('greater or less than a value that is not a number', () => {
      expect(reasonOf('user.id>abc')).toBe('number-expected');
    });

    it('greater or less than on a field that is not numeric', () => {
      expect(reasonOf('service>3')).toBe('operator-unsupported');
    });

    it('a regular expression after > or <', () => {
      expect(reasonOf('latency>/5/')).toBe('operator-unsupported');
    });

    it('a query longer than the limit', () => {
      expect(reasonOf('a'.repeat(1001))).toBe('too-long');
    });

    it('more clauses than the limit', () => {
      expect(reasonOf(Array.from({ length: 21 }, (_, index) => `w${index}`).join(' '))).toBe('too-many-clauses');
    });
  });

  it('writes back the text it was parsed from, trimmed', () => {
    const query = LogQuery.parse('  level:error  ');
    expect(query.ok && query.value.text).toBe('level:error');
  });

  describe('field', () => {
    it('names a log field, the level or an attribute', () => {
      expect(LogQuery.field('service')).toEqual({ ok: true, value: { kind: 'service' } });
      expect(LogQuery.field('level')).toEqual({ ok: true, value: 'severity' });
      expect(LogQuery.field('http.route')).toEqual({ ok: true, value: { kind: 'attribute', key: 'http.route' } });
    });

    it('refuses a name that is not a key', () => {
      for (const name of ['a b', '', 'a:b']) {
        const field = LogQuery.field(name);
        expect(!field.ok && field.error.params.reason).toBe('field-invalid');
      }
    });
  });
});
