import { describe, expect, it } from 'vitest';
import { HelpdeskIntegration } from './helpdesk-integration';
import { HelpdeskTicket, ticketUrlOf } from './helpdesk-ticket';

const NOW = new Date('2026-12-08T12:00:00Z');
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const GROUP = '6f1d2c3b-0000-4000-8000-0000000000e1';

describe('HelpdeskIntegration', () => {
  it('takes an https webhook, or http on the machine itself', () => {
    expect(HelpdeskIntegration.create(PROJECT, 'https://desk.example.com/hooks/tracklime', 's', true, NOW).ok).toBe(true);
    expect(HelpdeskIntegration.create(PROJECT, 'http://localhost:4000/hook', 's', true, NOW).ok).toBe(true);
  });

  it('refuses a plain http webhook on the internet and text that is not a URL', () => {
    for (const url of ['http://desk.example.com/hook', 'desk.example.com', '', 'ftp://desk.example.com']) {
      const integration = HelpdeskIntegration.create(PROJECT, url, 's', true, NOW);
      expect(!integration.ok && integration.error.code).toBe('HELPDESK_WEBHOOK_INVALID');
    }
  });

  it('can be turned off and gets a new secret when rotated', () => {
    const created = HelpdeskIntegration.create(PROJECT, 'https://desk.example.com/hook', 'old', true, NOW);
    if (!created.ok) return expect.fail('expected the integration');

    created.value.change('https://desk.example.com/hook', false, NOW);
    created.value.rotateSecret('new', NOW);

    expect(created.value.snapshot()).toMatchObject({ enabled: false, signingSecret: 'new' });
  });
});

describe('HelpdeskTicket', () => {
  it('links a ticket by its http(s) address', () => {
    const ticket = HelpdeskTicket.linked('t-1', PROJECT, GROUP, ' https://desk.example.com/tickets/42 ', NOW);

    expect(ticket.ok && ticket.value.snapshot()).toMatchObject({ ticketUrl: 'https://desk.example.com/tickets/42', origin: 'linked' });
  });

  it('refuses a link that is not an http(s) address', () => {
    const ticket = HelpdeskTicket.linked('t-1', PROJECT, GROUP, 'javascript:alert(1)', NOW);

    expect(!ticket.ok && ticket.error.code).toBe('HELPDESK_TICKET_URL_INVALID');
  });

  it('keeps an opened ticket without a link when the help desk answered none, or an unsafe one', () => {
    expect(HelpdeskTicket.opened('t-1', PROJECT, GROUP, null, NOW).snapshot().ticketUrl).toBeNull();
    expect(ticketUrlOf('javascript:alert(1)')).toBeNull();
  });
});
