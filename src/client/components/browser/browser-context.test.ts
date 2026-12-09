import { describe, expect, it } from 'vitest';
import { browserContextOf } from './browser-context';

describe('browserContextOf', () => {
  it('reads the session, the end user, the stack of the exception event and the breadcrumbs', () => {
    const context = browserContextOf({
      serviceVersion: '1.4.0',
      attributes: { 'session.id': 's1', 'enduser.email': 'ada@shop.com', 'tracklime.breadcrumbs': JSON.stringify([{ at: 1, category: 'click', message: 'button#pay' }]) },
      events: [{ name: 'exception', attributes: { 'exception.stacktrace': 'TypeError: x\n    at f (https://shop.com/a.js:1:2)' } }],
    });

    expect(context).toEqual({
      sessionId: 's1',
      endUser: 'ada@shop.com',
      stack: 'TypeError: x\n    at f (https://shop.com/a.js:1:2)',
      release: '1.4.0',
      breadcrumbs: [{ at: 1, category: 'click', message: 'button#pay' }],
    });
  });

  it('is null for a span without browser context, and ignores broken breadcrumbs', () => {
    expect(browserContextOf({ attributes: { 'http.method': 'GET' }, events: [] })).toBeNull();
    expect(browserContextOf({ attributes: { 'session.id': 's1', 'tracklime.breadcrumbs': '{' } })?.breadcrumbs).toEqual([]);
  });
});
