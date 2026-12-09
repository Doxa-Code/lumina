/**
 * The origin the text versions of the docs are written with when the real one is not known yet (at build time).
 * The server swaps it for the origin of each request. `.invalid` is reserved: it never names a real host.
 */
export const DOCS_ORIGIN_SENTINEL = 'https://docs-origin.invalid';

const SENTINEL_HOST = new URL(DOCS_ORIGIN_SENTINEL).host;

/** A text of the docs with the addresses written for the sentinel pointed at the given origin. */
export function withDocsOrigin(text: string, origin: string): string {
  return text.replaceAll(DOCS_ORIGIN_SENTINEL, origin).replaceAll(SENTINEL_HOST, new URL(origin).host);
}
