import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

export class InvalidHelpdeskTicketUrlError extends ValidationError<'HELPDESK_TICKET_URL_INVALID'> {
  constructor() {
    super('HELPDESK_TICKET_URL_INVALID', 'The ticket link must be an http(s) URL of up to 2000 characters.', { field: 'ticketUrl' });
  }
}

/** Opened: Tracklime sent the error group to the help desk. Linked: someone pasted the link of a ticket. */
export type HelpdeskTicketOrigin = 'opened' | 'linked';

export interface HelpdeskTicketSnapshot {
  id: string;
  projectId: string;
  errorGroupId: string;
  /** The ticket in the help desk; null when the help desk did not answer one. */
  ticketUrl: string | null;
  origin: HelpdeskTicketOrigin;
  createdAt: Date;
}

const URL_MAX_LENGTH = 2000;

/** The text as a ticket link, or null when it is not an http(s) address. */
export function ticketUrlOf(text: string | null | undefined): string | null {
  const trimmed = text?.trim() ?? '';
  if (trimmed.length === 0 || trimmed.length > URL_MAX_LENGTH || !URL.canParse(trimmed)) return null;
  return ['http:', 'https:'].includes(new URL(trimmed).protocol) ? trimmed : null;
}

/** A help desk ticket about an error group, so the next person sees the customer already reported it. */
export class HelpdeskTicket {
  private constructor(private readonly props: HelpdeskTicketSnapshot) {}

  static opened(id: string, projectId: string, errorGroupId: string, ticketUrl: string | null, now: Date): HelpdeskTicket {
    return new HelpdeskTicket({ id, projectId, errorGroupId, ticketUrl: ticketUrlOf(ticketUrl), origin: 'opened', createdAt: now });
  }

  static linked(id: string, projectId: string, errorGroupId: string, ticketUrl: string, now: Date): Either<InvalidHelpdeskTicketUrlError, HelpdeskTicket> {
    const url = ticketUrlOf(ticketUrl);
    if (url === null) return left(new InvalidHelpdeskTicketUrlError());
    return right(new HelpdeskTicket({ id, projectId, errorGroupId, ticketUrl: url, origin: 'linked', createdAt: now }));
  }

  static restore(snapshot: HelpdeskTicketSnapshot): HelpdeskTicket {
    return new HelpdeskTicket({ ...snapshot });
  }

  snapshot(): HelpdeskTicketSnapshot {
    return { ...this.props };
  }
}
