import type { HttpProbe } from '../../../application/usecases/uptime-ports.js';
import type { ProbeResult } from '../../../domain/uptime-monitor.js';

/** Requests the URL as a visitor would (GET, following redirects) and measures how long the answer took. */
export class FetchHttpProbe implements HttpProbe {
  constructor(private readonly request: typeof fetch = fetch) {}

  async probe(url: string, timeoutMs: number): Promise<ProbeResult> {
    const started = Date.now();
    try {
      const response = await this.request(url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'user-agent': 'Tracklime-Uptime/1.0' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      await response.body?.cancel();
      return { statusCode: response.status, responseMs: Date.now() - started };
    } catch (cause) {
      const timedOut = cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
      const reason = timedOut ? `Timed out after ${timeoutMs} ms` : `Could not connect: ${failureOf(cause)}`;
      return { failure: reason, responseMs: Date.now() - started };
    }
  }
}

/** The network error under fetch's generic "fetch failed": DNS, refused connection, TLS. */
function failureOf(cause: unknown): string {
  if (!(cause instanceof Error)) return String(cause);
  const inner = (cause as Error & { cause?: unknown }).cause;
  if (inner instanceof Error) return (inner as Error & { code?: string }).code ?? inner.message;
  return cause.message;
}
