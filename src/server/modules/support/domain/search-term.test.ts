import { describe, expect, it } from 'vitest';
import { SearchTerm } from './search-term';

describe('SearchTerm', () => {
  it('recognizes a trace id (32 hex digits) in any case', () => {
    const term = SearchTerm.create(' 4BF92F3577B34DA6A3CE929D0E0E4736 ');

    expect(term.ok && term.value.kind).toBe('trace-id');
    expect(term.ok && term.value.text).toBe('4bf92f3577b34da6a3ce929d0e0e4736');
  });

  it('recognizes a span id (16 hex digits)', () => {
    const term = SearchTerm.create('00f067aa0ba902b7');

    expect(term.ok && term.value.kind).toBe('span-id');
  });

  it('recognizes an email', () => {
    const term = SearchTerm.create('Ada@Shop.test');

    expect(term.ok && term.value.kind).toBe('email');
    expect(term.ok && term.value.text).toBe('Ada@Shop.test');
  });

  it('takes anything else as text', () => {
    const term = SearchTerm.create('payment declined');

    expect(term.ok && term.value.kind).toBe('text');
  });

  it.each(['', ' a ', 'x'.repeat(201)])('refuses %j', (text) => {
    const term = SearchTerm.create(text);

    expect(!term.ok && term.error.code).toBe('SEARCH_TERM_INVALID');
  });
});
