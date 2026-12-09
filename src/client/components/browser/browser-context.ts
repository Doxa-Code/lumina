/** What a span sent by the browser SDK (or by any app that sets these attributes) tells about who and how. */
export interface BrowserContext {
  sessionId: string | null;
  endUser: string | null;
  /** The minified stack of the exception, when the span has one. */
  stack: string | null;
  /** The release the stack belongs to: the service.version of the span. */
  release: string | null;
  breadcrumbs: Array<{ at: number; category: string; message: string }>;
}

interface SpanLike {
  attributes?: unknown;
  events?: unknown;
  serviceVersion?: string | null;
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? value : null);

function parseBreadcrumbs(value: unknown): BrowserContext['breadcrumbs'] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is BrowserContext['breadcrumbs'][number] => typeof item === 'object' && item !== null && typeof item.message === 'string')
      : [];
  } catch {
    return [];
  }
}

/** The browser context of a span, or null when it has none of it. */
export function browserContextOf(span: SpanLike): BrowserContext | null {
  const attributes = (span.attributes ?? {}) as Record<string, unknown>;
  const events = (Array.isArray(span.events) ? span.events : []) as Array<{ name?: string; attributes?: Record<string, unknown> }>;
  const exception = events.find((event) => event.name === 'exception');
  const context: BrowserContext = {
    sessionId: text(attributes['session.id']),
    endUser: text(attributes['enduser.id']) ?? text(attributes['user.id']) ?? text(attributes['enduser.email']) ?? text(attributes['user.email']),
    stack: text(exception?.attributes?.['exception.stacktrace']) ?? text(attributes['exception.stacktrace']),
    release: text(span.serviceVersion),
    breadcrumbs: parseBreadcrumbs(attributes['tracklime.breadcrumbs']),
  };
  return context.sessionId || context.stack || context.breadcrumbs.length > 0 ? context : null;
}
