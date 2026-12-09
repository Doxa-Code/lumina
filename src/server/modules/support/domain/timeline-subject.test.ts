import { describe, expect, it } from 'vitest';
import { TimelineSubject } from './timeline-subject';

describe('TimelineSubject', () => {
  it('finds an end user by the OpenTelemetry attributes that name a person', () => {
    const subject = TimelineSubject.create('end-user', ' ada@shop.test ');

    expect(subject.ok && subject.value.identifier).toBe('ada@shop.test');
    expect(subject.ok && subject.value.attributeKeys).toEqual(['enduser.id', 'user.id', 'enduser.email', 'user.email']);
  });

  it('finds a browser session by session.id', () => {
    const subject = TimelineSubject.create('browser-session', 'f1c3');

    expect(subject.ok && subject.value.attributeKeys).toEqual(['session.id']);
  });

  it.each(['', '   ', 'x'.repeat(257)])('refuses the identifier %j', (identifier) => {
    const subject = TimelineSubject.create('end-user', identifier);

    expect(!subject.ok && subject.error.code).toBe('TIMELINE_SUBJECT_INVALID');
  });

  it('tells the end user named by a set of attributes, preferring the id over the email', () => {
    expect(TimelineSubject.endUserOf({ 'user.email': 'ada@shop.test', 'enduser.id': 'ada-42' })).toBe('ada-42');
    expect(TimelineSubject.endUserOf({ 'user.email': 'ada@shop.test' })).toBe('ada@shop.test');
    expect(TimelineSubject.endUserOf({ 'http.method': 'GET' })).toBeNull();
    expect(TimelineSubject.endUserOf({ 'user.id': 42 })).toBe('42');
  });
});
