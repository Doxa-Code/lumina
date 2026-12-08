import { describe, expect, it } from 'vitest';
import { editableConfigOf, storedConfigOf } from './channel-config';

describe('editableConfigOf', () => {
  it('shows the recipients of an email channel as comma-separated text', () => {
    expect(editableConfigOf('email', { recipients: ['ana@example.com', 'bia@example.com'], fromEmail: 'alerts@example.com' })).toEqual({
      recipients: 'ana@example.com, bia@example.com',
      fromEmail: 'alerts@example.com',
    });
  });

  it('shows the custom headers of a webhook channel as JSON', () => {
    const editable = editableConfigOf('webhook', { url: 'https://example.com/hook', headers: { Authorization: 'Bearer token' } });

    expect(editable.url).toBe('https://example.com/hook');
    expect(JSON.parse(String(editable.headers))).toEqual({ Authorization: 'Bearer token' });
  });

  it('keeps every other value as stored, including the ones the form does not show', () => {
    const config = { webhookUrl: 'https://hooks.slack.com/services/x', channel: '#alerts', username: 'Tracklime', retries: 3 };

    expect(editableConfigOf('slack', config)).toEqual(config);
  });

  it('only turns into text the field that belongs to the channel type', () => {
    expect(editableConfigOf('slack', { recipients: ['ana@example.com'] })).toEqual({ recipients: ['ana@example.com'] });
    expect(editableConfigOf('email', { headers: { a: 'b' } })).toEqual({ headers: { a: 'b' } });
  });

  it('leaves a webhook without headers as it is', () => {
    expect(editableConfigOf('webhook', { url: 'https://example.com/hook', headers: null })).toEqual({ url: 'https://example.com/hook', headers: null });
  });

  it('does not change the config it was given', () => {
    const config = { recipients: ['ana@example.com'] };
    editableConfigOf('email', config);

    expect(config).toEqual({ recipients: ['ana@example.com'] });
  });
});

describe('storedConfigOf', () => {
  it('turns the recipients typed in the form into a list, without blanks', () => {
    expect(storedConfigOf('email', { recipients: ' ana@example.com, bia@example.com ,, ' })).toEqual({
      recipients: ['ana@example.com', 'bia@example.com'],
    });
  });

  it('turns the headers typed as JSON into an object', () => {
    expect(storedConfigOf('webhook', { url: 'https://example.com/hook', headers: '{"Authorization": "Bearer token"}' })).toEqual({
      url: 'https://example.com/hook',
      headers: { Authorization: 'Bearer token' },
    });
  });

  it('sends no headers when the field is empty or is not valid JSON', () => {
    expect(storedConfigOf('webhook', { url: 'https://example.com/hook', headers: '' })).toEqual({ url: 'https://example.com/hook', headers: undefined });
    expect(storedConfigOf('webhook', { url: 'https://example.com/hook', headers: '{not json' })).toEqual({ url: 'https://example.com/hook', headers: undefined });
  });

  it('keeps every other value as the form holds it', () => {
    const config = { routingKey: 'a'.repeat(32), severity: 'critical' };

    expect(storedConfigOf('pagerduty', config)).toEqual(config);
    expect(storedConfigOf('opsgenie', { apiKey: 'key', region: 'eu', priority: 'P1' })).toEqual({ apiKey: 'key', region: 'eu', priority: 'P1' });
  });

  it('gives back what editableConfigOf showed', () => {
    const email = { recipients: ['ana@example.com', 'bia@example.com'], subject: 'Alert' };
    const webhook = { url: 'https://example.com/hook', headers: { 'X-Team': 'ops' }, method: 'PUT' };

    expect(storedConfigOf('email', editableConfigOf('email', email))).toEqual(email);
    expect(storedConfigOf('webhook', editableConfigOf('webhook', webhook))).toEqual(webhook);
  });
});
