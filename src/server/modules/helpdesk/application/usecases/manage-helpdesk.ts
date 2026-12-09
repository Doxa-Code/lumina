import { type Either, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { HelpdeskIntegration, type InvalidHelpdeskWebhookError } from '../../domain/helpdesk-integration.js';
import { HelpdeskTicket, type InvalidHelpdeskTicketUrlError } from '../../domain/helpdesk-ticket.js';
import { ticketRequestOf } from '../../domain/helpdesk-ticket-request.js';
import type { HelpdeskIntegrationOutput, HelpdeskTicketOutput, SaveHelpdeskIntegrationInput } from '../dto/helpdesk-dto.js';
import { HelpdeskErrorGroupNotFoundError, HelpdeskNotConfiguredError, type HelpdeskUnreachableError } from './helpdesk-errors.js';
import type { HelpdeskErrorGroups, HelpdeskIntegrationRepository, HelpdeskTicketRepository, HelpdeskWebhook, SigningSecrets } from './helpdesk-ports.js';

const outputOf = (integration: HelpdeskIntegration): HelpdeskIntegrationOutput => {
  const { webhookUrl, signingSecret, enabled, updatedAt } = integration.snapshot();
  return { webhookUrl, signingSecret, enabled, updatedAt };
};

const ticketOutputOf = (ticket: HelpdeskTicket): HelpdeskTicketOutput => {
  const { id, ticketUrl, origin, createdAt } = ticket.snapshot();
  return { id, ticketUrl, origin, createdAt };
};

export class GetHelpdeskIntegration {
  constructor(private readonly integrations: HelpdeskIntegrationRepository) {}

  async execute(input: { projectId: string }): Promise<HelpdeskIntegrationOutput | null> {
    const integration = await this.integrations.find(input.projectId);
    return integration ? outputOf(integration) : null;
  }
}

export class SaveHelpdeskIntegration {
  constructor(
    private readonly integrations: HelpdeskIntegrationRepository,
    private readonly secrets: SigningSecrets,
    private readonly clock: Clock,
  ) {}

  async execute(input: SaveHelpdeskIntegrationInput): Promise<Either<InvalidHelpdeskWebhookError, HelpdeskIntegrationOutput>> {
    const now = this.clock.now();
    const existing = await this.integrations.find(input.projectId);
    const integration = existing
      ? existing.change(input.webhookUrl, input.enabled, now)
      : HelpdeskIntegration.create(input.projectId, input.webhookUrl, this.secrets.next(), input.enabled, now);
    if (!integration.ok) return integration;
    if (existing && input.rotateSecret) integration.value.rotateSecret(this.secrets.next(), now);
    await this.integrations.save(integration.value);
    return right(outputOf(integration.value));
  }
}

export class ListHelpdeskTickets {
  constructor(private readonly tickets: HelpdeskTicketRepository) {}

  async execute(input: { projectId: string; errorGroupId: string }): Promise<HelpdeskTicketOutput[]> {
    return (await this.tickets.listByErrorGroup(input.projectId, input.errorGroupId)).map(ticketOutputOf);
  }
}

/** Keeps the link of a ticket someone opened in the help desk by hand. */
export class LinkHelpdeskTicket {
  constructor(
    private readonly tickets: HelpdeskTicketRepository,
    private readonly errorGroups: HelpdeskErrorGroups,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: { projectId: string; errorGroupId: string; ticketUrl: string }): Promise<Either<HelpdeskErrorGroupNotFoundError | InvalidHelpdeskTicketUrlError, HelpdeskTicketOutput>> {
    const errorGroup = await this.errorGroups.find(input.projectId, input.errorGroupId);
    if (!errorGroup) return left(new HelpdeskErrorGroupNotFoundError());
    const ticket = HelpdeskTicket.linked(this.ids.next(), input.projectId, errorGroup.id, input.ticketUrl, this.clock.now());
    if (!ticket.ok) return ticket;
    await this.tickets.save(ticket.value);
    return right(ticketOutputOf(ticket.value));
  }
}

/** Opens a ticket in the project's help desk with what Tracklime knows about the error group. */
export class SendErrorGroupToHelpdesk {
  constructor(
    private readonly integrations: HelpdeskIntegrationRepository,
    private readonly tickets: HelpdeskTicketRepository,
    private readonly errorGroups: HelpdeskErrorGroups,
    private readonly webhook: HelpdeskWebhook,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly appUrl: string | null,
  ) {}

  async execute(input: {
    projectId: string;
    errorGroupId: string;
    note: string | null;
  }): Promise<Either<HelpdeskNotConfiguredError | HelpdeskErrorGroupNotFoundError | HelpdeskUnreachableError, HelpdeskTicketOutput>> {
    const integration = await this.integrations.find(input.projectId);
    if (!integration?.enabled) return left(new HelpdeskNotConfiguredError());
    const errorGroup = await this.errorGroups.find(input.projectId, input.errorGroupId);
    if (!errorGroup) return left(new HelpdeskErrorGroupNotFoundError());

    const now = this.clock.now();
    const request = ticketRequestOf(input.projectId, errorGroup, input.note, this.appUrl, now);
    const answer = await this.webhook.send(integration.webhookUrl, integration.signingSecret, request);
    if (!answer.ok) return answer;

    const ticket = HelpdeskTicket.opened(this.ids.next(), input.projectId, errorGroup.id, answer.value.ticketUrl, now);
    await this.tickets.save(ticket);
    return right(ticketOutputOf(ticket));
  }
}
