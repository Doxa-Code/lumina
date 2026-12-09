import type { HelpdeskTicketOrigin } from '../../domain/helpdesk-ticket.js';

export interface HelpdeskIntegrationOutput {
  webhookUrl: string;
  signingSecret: string;
  enabled: boolean;
  updatedAt: Date;
}

export interface SaveHelpdeskIntegrationInput {
  projectId: string;
  webhookUrl: string;
  enabled: boolean;
  /** A new signing secret; the first save always makes one. */
  rotateSecret: boolean;
}

export interface HelpdeskTicketOutput {
  id: string;
  ticketUrl: string | null;
  origin: HelpdeskTicketOrigin;
  createdAt: Date;
}
