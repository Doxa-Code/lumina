import type { Either } from '../../../../../shared/either.js';
import type { HelpdeskIntegration } from '../../domain/helpdesk-integration.js';
import type { HelpdeskTicket } from '../../domain/helpdesk-ticket.js';
import type { HelpdeskErrorGroup, HelpdeskTicketRequest } from '../../domain/helpdesk-ticket-request.js';
import type { HelpdeskUnreachableError } from './helpdesk-errors.js';

export interface HelpdeskIntegrationRepository {
  find(projectId: string): Promise<HelpdeskIntegration | null>;
  save(integration: HelpdeskIntegration): Promise<void>;
}

export interface HelpdeskTicketRepository {
  listByErrorGroup(projectId: string, errorGroupId: string): Promise<HelpdeskTicket[]>;
  save(ticket: HelpdeskTicket): Promise<void>;
}

/** The error groups of the project, with their latest occurrence. */
export interface HelpdeskErrorGroups {
  find(projectId: string, errorGroupId: string): Promise<HelpdeskErrorGroup | null>;
}

/** Posts the request to the webhook, signed with the secret, and reads the ticket link from the answer. */
export interface HelpdeskWebhook {
  send(webhookUrl: string, signingSecret: string, request: HelpdeskTicketRequest): Promise<Either<HelpdeskUnreachableError, { ticketUrl: string | null }>>;
}

export interface SigningSecrets {
  next(): string;
}
