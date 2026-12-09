import { describe, expect, it } from 'vitest';
import { highlightCode } from './highlight-code';

const textOf = (html: string) => html.replace(/<[^>]+>/g, '');

describe('highlightCode', () => {
  it('keeps a URL inside a string as one string, never as a comment', () => {
    const html = highlightCode(`const url = 'http://localhost:3000/v1/traces';`, 'typescript');
    expect(html).toContain(`<span class="text-emerald-400">'http://localhost:3000/v1/traces'</span>`);
    expect(html).not.toContain('PLACEHOLDER');
  });

  it('keeps a quote inside a comment as part of the comment', () => {
    const html = highlightCode(`// don't send it\nconst a = 1;`, 'typescript');
    expect(html).toContain(`<span class="text-gray-500">// don't send it</span>`);
  });

  it('gives back the code as it was, escaped, whatever it marks', () => {
    const code = `import { NodeSDK } from '@opentelemetry/sdk-node';\nconst headers = { 'Authorization': 'Bearer <your-api-key>' };`;
    expect(textOf(highlightCode(code, 'typescript'))).toBe(code.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  });

  it('leaves the code of a language it does not know unmarked', () => {
    expect(highlightCode('a < b', 'cobol')).toBe('a &lt; b');
  });
});
