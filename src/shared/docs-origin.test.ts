import { describe, expect, it } from 'vitest';
import { DOCS_ORIGIN_SENTINEL, withDocsOrigin } from './docs-origin';

describe('withDocsOrigin', () => {
  it('points the addresses written for any origin at the one the docs are served from', () => {
    const text = `See ${DOCS_ORIGIN_SENTINEL}/docs/queries.md\nurl: '${DOCS_ORIGIN_SENTINEL}/v1/traces'\nWithEndpoint("${new URL(DOCS_ORIGIN_SENTINEL).host}")`;
    expect(withDocsOrigin(text, 'https://tracklime.io')).toBe(
      `See https://tracklime.io/docs/queries.md\nurl: 'https://tracklime.io/v1/traces'\nWithEndpoint("tracklime.io")`,
    );
  });

  it('keeps the port of a local origin', () => {
    expect(withDocsOrigin(`${DOCS_ORIGIN_SENTINEL}/llms.txt`, 'http://localhost:3000')).toBe('http://localhost:3000/llms.txt');
  });
});
