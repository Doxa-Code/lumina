import { describe, expect, it } from 'vitest';
import { appendClause, attributeClause, queryFromLink } from './log-query-text';

describe('attributeClause', () => {
  it('writes @key:value, quoting values the search would read otherwise', () => {
    expect(attributeClause('user.id', '42')).toBe('@user.id:42');
    expect(attributeClause('error.message', 'card "visa" declined')).toBe('@error.message:"card \\"visa\\" declined"');
    expect(attributeClause('route', '/api/')).toBe('@route:"/api/"');
    expect(attributeClause('path', '*')).toBe('@path:"*"');
    expect(attributeClause('empty', '')).toBe('@empty:""');
  });

  it('writes the exclusion with a leading minus', () => {
    expect(attributeClause('user.id', '42', true)).toBe('-@user.id:42');
  });

  it('has no clause for a key the search cannot name', () => {
    expect(attributeClause('a b', 'x')).toBeNull();
  });
});

describe('appendClause', () => {
  it('adds the clause once, after the text', () => {
    expect(appendClause('', 'level:error')).toBe('level:error');
    expect(appendClause(' payment ', 'level:error')).toBe('payment level:error');
    expect(appendClause('payment level:error', 'level:error')).toBe('payment level:error');
  });
});

describe('queryFromLink', () => {
  it('turns the filters of an old link into clauses before the search', () => {
    expect(queryFromLink({ search: 'declined', serviceName: 'check out', severity: 17, attr: ['user.id=42', 'broken'] })).toBe(
      'service:"check out" level>=17 @user.id:42 declined',
    );
  });

  it('keeps the search alone without old filters', () => {
    expect(queryFromLink({ search: 'declined', serviceName: null, severity: null, attr: [] })).toBe('declined');
  });
});
