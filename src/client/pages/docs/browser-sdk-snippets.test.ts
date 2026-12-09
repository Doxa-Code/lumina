import { describe, expect, it } from 'vitest';
import { browserSdkSections, browserSdkSnippets } from './browser-sdk-snippets';

describe('browserSdkSnippets', () => {
  it('loads the SDK and sends source maps to the origin of the app', () => {
    const snippets = browserSdkSnippets('https://tracklime.io');
    expect(snippets.install).toContain('<script src="https://tracklime.io/sdk/browser.js"></script>');
    expect(snippets.sourceMaps).toContain('curl -X POST https://tracklime.io/v1/sourcemaps');
  });
});

describe('browserSdkSections', () => {
  it('describes the same steps in Portuguese, with the code commented in Portuguese', () => {
    const english = browserSdkSections('https://tracklime.io');
    const portuguese = browserSdkSections('https://tracklime.io', 'pt');
    expect(portuguese.map((section) => section.language)).toEqual(english.map((section) => section.language));
    expect(portuguese[0].title).toBe('Instalação');
    expect(portuguese[0].code).toContain('// a release: escolhe os source maps e marca o deploy');
    expect(portuguese[4].code).toContain('curl -X POST https://tracklime.io/v1/sourcemaps');
  });
});
