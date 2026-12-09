import type { RecordedError } from './otlp';

/** Random lowercase hex of the given number of bytes: 16 for a trace id, 8 for a span id. */
export function randomHex(bytes: number, random: (array: Uint8Array) => Uint8Array = (array) => crypto.getRandomValues(array)): string {
  return Array.from(random(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The W3C header that lets the backend continue the trace of a browser request. */
export const traceparentOf = (traceId: string, spanId: string) => `00-${traceId}-${spanId}-01`;

/** Whatever was thrown or rejected, as an error with a type, a message and a stack when there is one. */
export function describeError(value: unknown): RecordedError {
  if (value instanceof Error) return { type: value.name || 'Error', message: value.message || String(value), stack: value.stack ?? null };
  if (typeof value === 'string') return { type: 'Error', message: value, stack: null };
  const text = (() => {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  })();
  return { type: 'Error', message: text ?? String(value), stack: null };
}

/**
 * Whether the trace of a request to this URL goes along with it. Same origin always; another origin only when
 * listed, because the header makes the browser ask that server for permission (CORS preflight) first.
 */
export function propagatesTraceTo(url: string, pageOrigin: string, allowed: ReadonlyArray<string | RegExp>): boolean {
  const target = (() => {
    try {
      return new URL(url, pageOrigin);
    } catch {
      return null;
    }
  })();
  if (!target) return false;
  if (target.origin === pageOrigin) return true;
  return allowed.some((pattern) => (typeof pattern === 'string' ? target.href.startsWith(pattern) : pattern.test(target.href)));
}

export interface Breadcrumb {
  at: number;
  category: 'navigation' | 'click' | 'request' | 'console';
  message: string;
}

/** The last things the end user did before an error, sent with it. */
export class Breadcrumbs {
  private readonly items: Breadcrumb[] = [];

  constructor(private readonly max = 30) {}

  add(item: Breadcrumb): void {
    this.items.push({ ...item, message: item.message.slice(0, 200) });
    if (this.items.length > this.max) this.items.shift();
  }

  list(): Breadcrumb[] {
    return [...this.items];
  }
}

/** A browser session ends after this long without activity; the next visit starts a new one. */
export const SESSION_IDLE_MS = 30 * 60 * 1000;

export interface StoredSession {
  id: string;
  lastActivityAt: number;
}

/** The session to keep using, or a new one when there is none or it went idle. */
export function continueSession(stored: StoredSession | null, now: number, newId: () => string): StoredSession {
  if (stored && now - stored.lastActivityAt < SESSION_IDLE_MS) return { id: stored.id, lastActivityAt: now };
  return { id: newId(), lastActivityAt: now };
}

/** A short description of a clicked element: its tag, id or text. */
export function describeElement(element: { tagName: string; id?: string; textContent?: string | null }): string {
  const tag = element.tagName.toLowerCase();
  if (element.id) return `${tag}#${element.id}`;
  const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
  return text ? `${tag} "${text}"` : tag;
}
