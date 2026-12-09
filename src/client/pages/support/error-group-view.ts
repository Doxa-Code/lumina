/** The runbooks that can still be pinned to the error group: the ones not already shown with it. */
export function pinnableRunbooks<R extends { id: string }>(all: readonly R[], shown: ReadonlyArray<{ id: string }>): R[] {
  const shownIds = new Set(shown.map((runbook) => runbook.id));
  return all.filter((runbook) => !shownIds.has(runbook.id));
}

export type TicketOrigin = 'opened' | 'linked';

export const TICKET_ORIGIN_LABELS: Readonly<Record<TicketOrigin, string>> = {
  opened: 'Sent from Tracklime',
  linked: 'Linked by hand',
};

/** The ticket as the list shows it: its address without the scheme, or a note when the help desk answered none. */
export function ticketTextOf(ticketUrl: string | null): string {
  return ticketUrl ? ticketUrl.replace(/^https?:\/\//, '') : 'The help desk answered no ticket link';
}
