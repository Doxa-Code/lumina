import { describe, expect, it } from 'vitest';
import { inlineParts, sectionId } from './docs-text';

describe('sectionId', () => {
  it('turns a heading into a kebab-case anchor', () => {
    expect(sectionId('Log search: words, phrases and regular expressions')).toBe('log-search-words-phrases-and-regular-expressions');
    expect(sectionId('  Queries — the parts  ')).toBe('queries-the-parts');
  });

  it('keeps the letters of a heading with accents, without the accents', () => {
    expect(sectionId('Busca de logs: expressões regulares e níveis')).toBe('busca-de-logs-expressoes-regulares-e-niveis');
  });
});

describe('inlineParts', () => {
  it('splits a text into plain parts and the code written between backticks', () => {
    expect(inlineParts('Write `level>=warn` or `level:error`.')).toEqual([
      { code: false, text: 'Write ' },
      { code: true, text: 'level>=warn' },
      { code: false, text: ' or ' },
      { code: true, text: 'level:error' },
      { code: false, text: '.' },
    ]);
  });

  it('keeps a text without backticks whole, and an unpaired backtick as text', () => {
    expect(inlineParts('No code here')).toEqual([{ code: false, text: 'No code here' }]);
    expect(inlineParts('A lone ` stays')).toEqual([{ code: false, text: 'A lone ` stays' }]);
  });
});
