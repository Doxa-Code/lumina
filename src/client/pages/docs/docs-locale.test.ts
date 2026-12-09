import { describe, expect, it } from 'vitest';
import { docsLocaleOf } from './docs-locale';

describe('docsLocaleOf', () => {
  it('reads the docs in Portuguese for a browser in any Portuguese', () => {
    expect(docsLocaleOf(['pt-BR', 'en-US'])).toBe('pt');
    expect(docsLocaleOf(['PT-pt'])).toBe('pt');
  });

  it('takes the first language of the browser the docs are written in', () => {
    expect(docsLocaleOf(['fr-FR', 'en-GB', 'pt-BR'])).toBe('en');
    expect(docsLocaleOf(['de', 'pt'])).toBe('pt');
  });

  it('falls back to English when the browser names no language the docs have', () => {
    expect(docsLocaleOf(['ja-JP'])).toBe('en');
    expect(docsLocaleOf([])).toBe('en');
  });
});
