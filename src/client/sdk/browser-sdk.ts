/**
 * The Tracklime browser SDK, served at /sdk/browser.js as the global `Tracklime`:
 *
 *   <script src="https://tracklime.io/sdk/browser.js"></script>
 *   <script>Tracklime.init({ apiKey: 'obs_...', serviceName: 'shop-web', serviceVersion: '1.4.0' })</script>
 *
 * It sends errors (as failed spans with the exception), requests (fetch and XMLHttpRequest), page loads and logs,
 * all marked with the browser session and the end user, and, when asked, a recording of the session.
 */
import { type Attributes, type RecordedError, type RecordedLog, type RecordedSpan, type Severity, toOtlpLogs, toOtlpTraces } from './otlp';
import {
  Breadcrumbs,
  type StoredSession,
  continueSession,
  describeElement,
  describeError,
  propagatesTraceTo,
  randomHex,
  traceparentOf,
} from './sdk-helpers';

export interface TracklimeOptions {
  /** An API key of the project with the ingest permission. */
  apiKey: string;
  /** The application, as service.name. */
  serviceName: string;
  /** The release, as service.version: it picks the uploaded source maps and marks deployments. */
  serviceVersion?: string;
  environment?: string;
  /** Where Tracklime is. Default: where this script was loaded from. */
  endpoint?: string;
  /** Other origins (URL prefixes or patterns) whose requests carry the trace. Default: only the page origin. */
  propagateTraceTo?: Array<string | RegExp>;
  /** Record the screen of the sessions (inputs are always masked). Default: false. */
  recordSessions?: boolean;
  /** Share of sessions recorded, 0 to 1. Default: 1. */
  sessionSampleRate?: number;
  /** Send console.error and console.warn as logs. Default: true. */
  captureConsole?: boolean;
}

interface EndUser {
  id?: string;
  email?: string;
}

const SESSION_KEY = 'tracklime.session';
const RECORDING_SEQUENCE_KEY = 'tracklime.recording';
const FLUSH_EVERY_MS = 5000;
const MAX_QUEUE = 50;

const scriptSource = typeof document !== 'undefined' ? (document.currentScript as HTMLScriptElement | null)?.src ?? null : null;

let options: TracklimeOptions | null = null;
let endpoint = '';
let endUser: EndUser = {};
let spanQueue: RecordedSpan[] = [];
let logQueue: RecordedLog[] = [];
let recordedEvents: Array<{ timestamp: number }> = [];
const breadcrumbs = new Breadcrumbs();
const originalFetch = typeof window !== 'undefined' ? window.fetch.bind(window) : fetch;

export function init(given: TracklimeOptions): void {
  if (options) return;
  options = given;
  endpoint = (given.endpoint ?? (scriptSource ? new URL(scriptSource).origin : window.location.origin)).replace(/\/+$/, '');
  window.addEventListener('error', (event) => captureException(event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => captureException(event.reason));
  document.addEventListener('click', onClick, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush(true));
  window.addEventListener('pagehide', () => flush(true));
  patchHistory();
  patchFetch();
  patchXhr();
  if (given.captureConsole !== false) patchConsole();
  recordPageLoad();
  window.setInterval(() => flush(false), FLUSH_EVERY_MS);
  if (given.recordSessions && Math.random() < (given.sessionSampleRate ?? 1)) startRecording();
}

/** Names the end user of the following telemetry; null forgets them (sign out). */
export function setUser(user: EndUser | null): void {
  endUser = user ? { ...user } : {};
}

export function getSessionId(): string {
  return session().id;
}

export function captureException(error: unknown, attributes: Attributes = {}): void {
  if (!options) return;
  const described: RecordedError = describeError(error);
  const now = Date.now();
  enqueueSpan({
    traceId: randomHex(16),
    spanId: randomHex(8),
    name: `${described.type}: ${described.message}`.slice(0, 200),
    kind: 'internal',
    startMs: now,
    endMs: now,
    attributes: {
      ...attributes,
      'exception.type': described.type,
      'exception.message': described.message,
      'tracklime.breadcrumbs': JSON.stringify(breadcrumbs.list()),
    },
    failed: true,
    error: described,
  });
  flush(false);
}

export function log(severity: Severity, message: string, attributes: Attributes = {}): void {
  if (!options) return;
  logQueue.push({ timeMs: Date.now(), severity, message, attributes: { ...attributes, ...context() } });
  if (logQueue.length >= MAX_QUEUE) flush(false);
}

/** Sends what is queued now: on page hide too, so the last requests and errors are not lost. */
export function flush(leavingPage: boolean): void {
  if (!options) return;
  const resource: Attributes = {
    'service.name': options.serviceName,
    'service.version': options.serviceVersion,
    'deployment.environment': options.environment,
    'telemetry.sdk.name': 'tracklime-browser',
    'telemetry.sdk.language': 'webjs',
  };
  if (spanQueue.length > 0) send('/v1/traces', toOtlpTraces(resource, spanQueue), leavingPage);
  if (logQueue.length > 0) send('/v1/logs', toOtlpLogs(resource, logQueue), leavingPage);
  spanQueue = [];
  logQueue = [];
  flushRecording(leavingPage);
}

function send(path: string, body: unknown, leavingPage: boolean): void {
  if (!options) return;
  originalFetch(`${endpoint}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': options.apiKey },
    body: JSON.stringify(body),
    keepalive: leavingPage,
  }).catch(() => undefined);
}

function session(): StoredSession {
  const stored = (() => {
    try {
      return JSON.parse(window.sessionStorage.getItem(SESSION_KEY) ?? 'null') as StoredSession | null;
    } catch {
      return null;
    }
  })();
  const current = continueSession(stored, Date.now(), () => randomHex(16));
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(current));
  } catch {
    // Storage may be blocked: the session then lasts as long as the page.
  }
  return current;
}

/** What marks every span and log: the session, the end user and where they were. */
function context(): Attributes {
  return {
    'session.id': session().id,
    'enduser.id': endUser.id,
    'enduser.email': endUser.email,
    'url.full': window.location.href,
    'user_agent.original': navigator.userAgent,
  };
}

function enqueueSpan(span: RecordedSpan): void {
  spanQueue.push({ ...span, attributes: { ...span.attributes, ...context() } });
  if (spanQueue.length >= MAX_QUEUE) flush(false);
}

function onClick(event: MouseEvent): void {
  const target = event.target as Element | null;
  if (target && 'tagName' in target) breadcrumbs.add({ at: Date.now(), category: 'click', message: describeElement(target as HTMLElement) });
}

function patchHistory(): void {
  const note = () => breadcrumbs.add({ at: Date.now(), category: 'navigation', message: window.location.pathname + window.location.search });
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method].bind(history);
    history[method] = (...args: Parameters<History['pushState']>) => {
      original(...args);
      note();
    };
  }
  window.addEventListener('popstate', note);
}

function recordPageLoad(): void {
  const record = () => {
    const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (!navigation) return;
    const start = performance.timeOrigin;
    enqueueSpan({
      traceId: randomHex(16),
      spanId: randomHex(8),
      name: `page load ${window.location.pathname}`,
      kind: 'internal',
      startMs: start,
      endMs: start + navigation.loadEventEnd,
      attributes: {
        'browser.page.dom_content_loaded_ms': Math.round(navigation.domContentLoadedEventEnd),
        'browser.page.first_byte_ms': Math.round(navigation.responseStart),
      },
      failed: false,
    });
  };
  if (document.readyState === 'complete') window.setTimeout(record, 0);
  else window.addEventListener('load', () => window.setTimeout(record, 0), { once: true });
}

/** A request of the page, traced as a client span; failed when the network failed or the server answered 5xx. */
function traceRequest(method: string, url: string): { headers: Record<string, string>; end: (status: number | null) => void } {
  const traceId = randomHex(16);
  const spanId = randomHex(8);
  const startMs = Date.now();
  const target = new URL(url, window.location.href);
  const headers: Record<string, string> = propagatesTraceTo(target.href, window.location.origin, options?.propagateTraceTo ?? []) ? { traceparent: traceparentOf(traceId, spanId) } : {};
  return {
    headers,
    end: (status) => {
      breadcrumbs.add({ at: Date.now(), category: 'request', message: `${method} ${target.pathname} ${status ?? 'network error'}` });
      enqueueSpan({
        traceId,
        spanId,
        name: `${method} ${target.pathname}`,
        kind: 'client',
        startMs,
        endMs: Date.now(),
        attributes: { 'http.request.method': method, 'server.address': target.host, 'http.response.status_code': status ?? undefined, 'url.path': target.pathname },
        failed: status === null || status >= 500,
        statusMessage: status === null ? 'Network error' : `HTTP ${status}`,
      });
    },
  };
}

const isOwnRequest = (url: string) => url.startsWith(endpoint + '/v1/');

function patchFetch(): void {
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (isOwnRequest(new URL(url, window.location.href).href)) return originalFetch(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const traced = traceRequest(method, url);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    Object.entries(traced.headers).forEach(([name, value]) => headers.set(name, value));
    return originalFetch(input, { ...init, headers }).then(
      (response) => {
        traced.end(response.status);
        return response;
      },
      (error: unknown) => {
        traced.end(null);
        return Promise.reject(error);
      },
    );
  };
}

function patchXhr(): void {
  const open = XMLHttpRequest.prototype.open;
  const sendRequest = XMLHttpRequest.prototype.send;
  const requests = new WeakMap<XMLHttpRequest, { method: string; url: string }>();
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    requests.set(this, { method: method.toUpperCase(), url: String(url) });
    return (open as (...args: unknown[]) => void).call(this, method, url, ...rest);
  } as XMLHttpRequest['open'];
  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
    const request = requests.get(this);
    if (request && !isOwnRequest(new URL(request.url, window.location.href).href)) {
      const traced = traceRequest(request.method, request.url);
      Object.entries(traced.headers).forEach(([name, value]) => this.setRequestHeader(name, value));
      this.addEventListener('loadend', () => traced.end(this.status === 0 ? null : this.status), { once: true });
    }
    return sendRequest.call(this, body);
  };
}

function patchConsole(): void {
  for (const [method, severity] of [
    ['error', 'error'],
    ['warn', 'warn'],
  ] as const) {
    const original = console[method].bind(console);
    console[method] = (...args: unknown[]) => {
      original(...args);
      const message = args.map((arg) => (arg instanceof Error ? `${arg.name}: ${arg.message}` : typeof arg === 'string' ? arg : describeError(arg).message)).join(' ');
      breadcrumbs.add({ at: Date.now(), category: 'console', message });
      log(severity, message.slice(0, 2000));
    };
  }
}

/** The recorder is a second script, loaded only when sessions are recorded, so the SDK stays small. */
function startRecording(): void {
  const base = scriptSource ? scriptSource.replace(/[^/]*$/, '') : `${endpoint}/sdk/`;
  const script = document.createElement('script');
  script.src = `${base}browser-recorder.js`;
  script.async = true;
  script.onload = () => {
    const record = (window as unknown as { TracklimeRecorder?: { record: (options: object) => unknown } }).TracklimeRecorder?.record;
    record?.({
      emit: (event: { timestamp: number }) => {
        recordedEvents.push(event);
      },
      maskAllInputs: true,
      blockClass: 'tracklime-block',
      maskTextClass: 'tracklime-mask',
    });
  };
  document.head.appendChild(script);
}

function flushRecording(leavingPage: boolean): void {
  if (recordedEvents.length === 0 || !options) return;
  const sessionId = session().id;
  const sequenceKey = `${RECORDING_SEQUENCE_KEY}.${sessionId}`;
  const sequence = Number(window.sessionStorage.getItem(sequenceKey) ?? '0');
  window.sessionStorage.setItem(sequenceKey, String(sequence + 1));
  send('/v1/recordings', { sessionId, sequence, events: recordedEvents }, leavingPage && JSON.stringify(recordedEvents).length < 60_000);
  recordedEvents = [];
}
