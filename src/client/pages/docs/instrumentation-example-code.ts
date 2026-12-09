/** The address the examples are written with, as a developer runs Tracklime on their machine. */
const EXAMPLE_ORIGIN = 'http://localhost:3000';
const EXAMPLE_HOST = '"localhost:3000"';

/** An instrumentation example pointed at the server the docs are served from. */
export function instrumentationExampleCode(code: string, origin: string): string {
  const host = new URL(origin).host;
  return code.replaceAll(EXAMPLE_ORIGIN, origin).replaceAll(EXAMPLE_HOST, `"${host}"`);
}
