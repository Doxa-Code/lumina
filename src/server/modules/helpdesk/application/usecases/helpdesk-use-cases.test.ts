import { describe, expect, it } from 'vitest';
import { left, right } from '../../../../../shared/either.js';
import type { HelpdeskIntegration } from '../../domain/helpdesk-integration.js';
import type { HelpdeskTicket } from '../../domain/helpdesk-ticket.js';
import type { HelpdeskErrorGroup, HelpdeskTicketRequest } from '../../domain/helpdesk-ticket-request.js';
import { HelpdeskUnreachableError } from './helpdesk-errors.js';
import type { HelpdeskWebhook } from './helpdesk-ports.js';
import { GetHelpdeskIntegration, LinkHelpdeskTicket, ListHelpdeskTickets, SaveHelpdeskIntegration, SendErrorGroupToHelpdesk } from './manage-helpdesk.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const GROUP: HelpdeskErrorGroup = {
  id: '6f1d2c3b-0000-4000-8000-0000000000e1',
  title: 'card declined',
  type: 'PaymentError',
  status: 'active',
  services: ['shop'],
  occurrences: 3,
  firstSeenAt: new Date('2026-12-01T10:00:00Z'),
  lastSeenAt: new Date('2026-12-08T10:00:00Z'),
  latestOccurrence: {
    traceId: 'a'.repeat(32),
    serviceName: 'shop',
    release: '1.4.0',
    occurredAt: new Date('2026-12-08T10:00:00Z'),
    message: 'card declined',
    stackTrace: 'at pay (pay.ts:10)',
    endUser: 'ada@shop.test',
    sessionId: null,
  },
};

function setup(answer: Awaited<ReturnType<HelpdeskWebhook['send']>> = right({ ticketUrl: 'https://desk.example.com/tickets/42' })) {
  let integration: HelpdeskIntegration | null = null;
  const tickets: HelpdeskTicket[] = [];
  const sent: Array<{ url: string; secret: string; request: HelpdeskTicketRequest }> = [];
  let secret = 0;
  let id = 0;
  const integrations = { find: async () => integration, save: async (saved: HelpdeskIntegration) => void (integration = saved) };
  const ticketRepository = {
    listByErrorGroup: async (_projectId: string, errorGroupId: string) => tickets.filter((ticket) => ticket.snapshot().errorGroupId === errorGroupId),
    save: async (ticket: HelpdeskTicket) => void tickets.push(ticket),
  };
  const errorGroups = { find: async (_projectId: string, errorGroupId: string) => (errorGroupId === GROUP.id ? GROUP : null) };
  const webhook: HelpdeskWebhook = {
    send: async (url, signingSecret, request) => {
      sent.push({ url, secret: signingSecret, request });
      return answer;
    },
  };
  const ids = { next: () => `00000000-0000-4000-8000-00000000000${++id}` };
  const clock = { now: () => NOW };
  return {
    sent,
    save: new SaveHelpdeskIntegration(integrations, { next: () => `secret-${++secret}` }, clock),
    get: new GetHelpdeskIntegration(integrations),
    send: new SendErrorGroupToHelpdesk(integrations, ticketRepository, errorGroups, webhook, ids, clock, 'https://tracklime.example.com'),
    link: new LinkHelpdeskTicket(ticketRepository, errorGroups, ids, clock),
    list: new ListHelpdeskTickets(ticketRepository),
  };
}

describe('SaveHelpdeskIntegration', () => {
  it('makes a signing secret on the first save and keeps it until asked for a new one', async () => {
    const { save, get } = setup();

    await save.execute({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook', enabled: true, rotateSecret: false });
    await save.execute({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook2', enabled: true, rotateSecret: false });
    expect(await get.execute({ projectId: PROJECT })).toMatchObject({ webhookUrl: 'https://desk.example.com/hook2', signingSecret: 'secret-1' });

    await save.execute({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook2', enabled: true, rotateSecret: true });
    expect((await get.execute({ projectId: PROJECT }))?.signingSecret).toBe('secret-2');
  });
});

describe('SendErrorGroupToHelpdesk', () => {
  it('sends the error group, signed, with links back to Tracklime, and keeps the ticket the help desk answered', async () => {
    const { save, send, list, sent } = setup();
    await save.execute({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook', enabled: true, rotateSecret: false });

    const ticket = await send.execute({ projectId: PROJECT, errorGroupId: GROUP.id, note: ' customer #881 ' });

    expect(ticket.ok && ticket.value).toMatchObject({ ticketUrl: 'https://desk.example.com/tickets/42', origin: 'opened' });
    expect(sent[0]).toMatchObject({ url: 'https://desk.example.com/hook', secret: 'secret-1' });
    expect(sent[0]?.request).toMatchObject({
      event: 'error_group.sent',
      note: 'customer #881',
      errorGroup: { title: 'card declined', url: `https://tracklime.example.com/error-groups/${GROUP.id}` },
      latestOccurrence: { endUser: 'ada@shop.test', endUserUrl: 'https://tracklime.example.com/end-users/ada%40shop.test' },
    });
    expect(await list.execute({ projectId: PROJECT, errorGroupId: GROUP.id })).toHaveLength(1);
  });

  it('refuses to send when the project has no help desk, or turned it off', async () => {
    const { save, send } = setup();
    expect(await send.execute({ projectId: PROJECT, errorGroupId: GROUP.id, note: null })).toMatchObject({ ok: false, error: { code: 'HELPDESK_NOT_CONFIGURED' } });

    await save.execute({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook', enabled: false, rotateSecret: false });
    expect(await send.execute({ projectId: PROJECT, errorGroupId: GROUP.id, note: null })).toMatchObject({ ok: false, error: { code: 'HELPDESK_NOT_CONFIGURED' } });
  });

  it('keeps no ticket when the help desk failed', async () => {
    const { save, send, list } = setup(left(new HelpdeskUnreachableError('HTTP 500')));
    await save.execute({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook', enabled: true, rotateSecret: false });

    const ticket = await send.execute({ projectId: PROJECT, errorGroupId: GROUP.id, note: null });

    expect(!ticket.ok && ticket.error.code).toBe('HELPDESK_UNREACHABLE');
    expect(await list.execute({ projectId: PROJECT, errorGroupId: GROUP.id })).toEqual([]);
  });
});

describe('LinkHelpdeskTicket', () => {
  it('links a ticket opened by hand to an error group of the project', async () => {
    const { link } = setup();

    expect((await link.execute({ projectId: PROJECT, errorGroupId: GROUP.id, ticketUrl: 'https://desk.example.com/tickets/7' })).ok).toBe(true);
    const missing = await link.execute({ projectId: PROJECT, errorGroupId: '6f1d2c3b-0000-4000-8000-0000000000e2', ticketUrl: 'https://desk.example.com/tickets/7' });
    expect(!missing.ok && missing.error.code).toBe('ERROR_GROUPS_NOT_FOUND');
  });
});
