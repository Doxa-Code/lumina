import { describe, expect, it } from 'vitest';
import { pinnableRunbooks, ticketTextOf } from './error-group-view';

describe('pinnableRunbooks', () => {
  it('offers only the runbooks not already shown with the error group', () => {
    const all = [{ id: 'a', title: 'Payments' }, { id: 'b', title: 'Disk' }, { id: 'c', title: 'Auth' }];

    expect(pinnableRunbooks(all, [{ id: 'b' }]).map((runbook) => runbook.title)).toEqual(['Payments', 'Auth']);
  });
});

describe('ticketTextOf', () => {
  it('shows the ticket address without the scheme, or says there is none', () => {
    expect(ticketTextOf('https://desk.example.com/tickets/42')).toBe('desk.example.com/tickets/42');
    expect(ticketTextOf(null)).toBe('The help desk answered no ticket link');
  });
});
