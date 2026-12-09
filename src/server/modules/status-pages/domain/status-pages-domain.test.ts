import { describe, expect, it } from 'vitest';
import { overallStatusOf } from './overall-status.js';
import { StatusIncident } from './status-incident.js';
import { StatusPage } from './status-page.js';

const AT = new Date('2026-12-08T12:00:00Z');
const LATER = new Date('2026-12-08T13:00:00Z');

describe('StatusPage', () => {
  it('lowercases the slug and refuses one with other characters or too short', () => {
    const created = StatusPage.create('s1', 'p1', { slug: 'Shop-Status', title: ' Shop ', description: '', published: false }, AT);
    expect(created.ok && created.value.snapshot()).toMatchObject({ slug: 'shop-status', title: 'Shop', description: null });
    const invalid = StatusPage.create('s1', 'p1', { slug: 'a', title: 'Shop', description: null, published: true }, AT);
    expect(!invalid.ok && invalid.error.params).toEqual({ field: 'slug' });
    expect(StatusPage.create('s1', 'p1', { slug: 'shop status', title: 'Shop', description: null, published: true }, AT).ok).toBe(false);
  });
});

describe('StatusIncident', () => {
  const opened = () => {
    const incident = StatusIncident.open({ incident: 'i1', update: 'u1' }, 'p1', { title: 'Checkout slow', impact: 'degraded', message: 'Looking into it' }, AT);
    return incident.ok ? incident.value : expect.fail('invalid incident');
  };

  it('opens investigating, with its first update', () => {
    expect(opened().snapshot()).toMatchObject({ status: 'investigating', resolvedAt: null, updates: [{ status: 'investigating', message: 'Looking into it' }] });
  });

  it('is resolved by a resolved update and takes no update after it', () => {
    const incident = opened();
    incident.postUpdate('u2', 'resolved', 'Fixed', LATER);
    expect(incident.snapshot()).toMatchObject({ status: 'resolved', resolvedAt: LATER });
    const after = incident.postUpdate('u3', 'monitoring', 'Again', LATER);
    expect(!after.ok && after.error.code).toBe('STATUS_INCIDENT_RESOLVED');
  });

  it('refuses an empty message', () => {
    const update = opened().postUpdate('u2', 'identified', '  ', LATER);
    expect(!update.ok && update.error.code).toBe('STATUS_INCIDENT_INVALID');
  });
});

describe('overallStatusOf', () => {
  it('is an outage with a monitor down or an outage incident, degraded with a degraded incident', () => {
    expect(overallStatusOf(['up', 'down'], [])).toBe('outage');
    expect(overallStatusOf(['up'], ['degraded', 'outage'])).toBe('outage');
    expect(overallStatusOf(['up', 'pending'], ['degraded'])).toBe('degraded');
    expect(overallStatusOf(['up'], [])).toBe('operational');
  });
});
