import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { callProcedure } from '../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../kernel/infra/drivers/trpc/trpc.js';
import { GetHelpdeskIntegration, LinkHelpdeskTicket, ListHelpdeskTickets, SaveHelpdeskIntegration, SendErrorGroupToHelpdesk } from '../../application/usecases/manage-helpdesk.js';
import type { HelpdeskTicketRequest } from '../../domain/helpdesk-ticket-request.js';
import { RandomSigningSecrets } from './secrets/random-signing-secrets.js';
import { createHelpdeskRouter } from './trpc/helpdesk-router.js';
import { SignedHelpdeskWebhook } from './webhook/signed-helpdesk-webhook.js';

async function serve(handler: Parameters<typeof createServer>[1]) {
  const server = createServer(handler).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close() };
}

const REQUEST: HelpdeskTicketRequest = {
  event: 'error_group.sent',
  sentAt: '2026-12-08T12:00:00.000Z',
  projectId: 'p-1',
  note: null,
  errorGroup: { id: 'g-1', title: 'card declined', type: null, status: 'active', services: ['shop'], occurrences: 1, firstSeenAt: '', lastSeenAt: '', url: null },
  latestOccurrence: null,
};

describe('SignedHelpdeskWebhook', () => {
  it('posts the JSON signed with HMAC-SHA256 of the body and reads the ticket link of the answer', async () => {
    let received: { signature: string | undefined; body: string } | null = null;
    const desk = await serve((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        received = { signature: req.headers['x-tracklime-signature'] as string | undefined, body };
        res.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify({ ticketUrl: 'https://desk.example.com/tickets/42' }));
      });
    });

    const answer = await new SignedHelpdeskWebhook().send(`${desk.url}/hook`, 'whsec_test', REQUEST);
    desk.close();

    expect(answer).toEqual({ ok: true, value: { ticketUrl: 'https://desk.example.com/tickets/42' } });
    const { signature, body } = received ?? expect.fail('expected the request');
    expect(signature).toBe(`sha256=${createHmac('sha256', 'whsec_test').update(body).digest('hex')}`);
    expect(JSON.parse(body)).toMatchObject({ event: 'error_group.sent', errorGroup: { title: 'card declined' } });
  });

  it('takes an answer without a ticket link, and fails on an error status or no connection', async () => {
    const empty = await serve((_req, res) => res.writeHead(204).end());
    const broken = await serve((_req, res) => res.writeHead(500).end('boom'));
    const webhook = new SignedHelpdeskWebhook();

    expect(await webhook.send(empty.url, 's', REQUEST)).toEqual({ ok: true, value: { ticketUrl: null } });
    expect(await webhook.send(broken.url, 's', REQUEST)).toMatchObject({ ok: false, error: { code: 'HELPDESK_UNREACHABLE', params: { reason: 'HTTP 500' } } });
    empty.close();
    broken.close();
    expect(await webhook.send('http://127.0.0.1:1', 's', REQUEST)).toMatchObject({ ok: false, error: { code: 'HELPDESK_UNREACHABLE' } });
  });
});

describe('RandomSigningSecrets', () => {
  it('makes a different 32-byte secret each time', () => {
    const secrets = new RandomSigningSecrets();
    const first = secrets.next();

    expect(first).toMatch(/^whsec_[0-9a-f]{64}$/);
    expect(secrets.next()).not.toBe(first);
  });
});

describe('helpdesk router', () => {
  function setup() {
    const integrations = { find: async () => null, save: async () => undefined };
    const tickets = { listByErrorGroup: async () => [], save: async () => undefined };
    const errorGroups = { find: async () => null };
    const clock = { now: () => new Date('2026-12-08T12:00:00Z') };
    const ids = { next: () => '00000000-0000-4000-8000-000000000001' };
    return router({
      helpdesk: createHelpdeskRouter({
        getHelpdeskIntegration: new GetHelpdeskIntegration(integrations),
        saveHelpdeskIntegration: new SaveHelpdeskIntegration(integrations, new RandomSigningSecrets(), clock),
        listHelpdeskTickets: new ListHelpdeskTickets(tickets),
        linkHelpdeskTicket: new LinkHelpdeskTicket(tickets, errorGroups, ids, clock),
        sendErrorGroupToHelpdesk: new SendErrorGroupToHelpdesk(integrations, tickets, errorGroups, new SignedHelpdeskWebhook(), ids, clock, null),
      }),
    });
  }

  it('answers 422 when sending to a help desk the project does not have', async () => {
    const answer = await callProcedure(setup(), 'helpdesk.send', { errorGroupId: '6f1d2c3b-0000-4000-8000-0000000000e1' }, { mutation: true });

    expect(answer.status).toBe(422);
    expect(answer.appError).toMatchObject({ code: 'HELPDESK_NOT_CONFIGURED' });
  });

  it('answers 400 for a webhook that is not https', async () => {
    const answer = await callProcedure(setup(), 'helpdesk.saveIntegration', { webhookUrl: 'http://desk.example.com', enabled: true }, { mutation: true });

    expect(answer.status).toBe(400);
    expect(answer.appError).toMatchObject({ code: 'HELPDESK_WEBHOOK_INVALID' });
  });
});
