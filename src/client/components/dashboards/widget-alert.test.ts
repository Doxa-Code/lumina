import { describe, expect, it } from 'vitest';
import { draftFromSearch, draftParamOf } from '../alerts/alert-draft';
import { widgetAlertPathOf } from './widget-alert';

const query = {
  dataset: 'logs' as const,
  filters: [{ field: 'severityText', operator: '=' as const, value: 'ERROR' }],
  calculation: { operator: 'count' as const, field: null },
  groupBy: ['serviceName'],
};

describe('widgetAlertPathOf', () => {
  it('opens a new alert on the query of the widget, named after it', () => {
    const path = widgetAlertPathOf({ type: 'query', title: 'Errors per service', config: { query, chart: 'bar' } });

    expect(path?.startsWith('/alerts/new?')).toBe(true);
    const draft = draftFromSearch(draftParamOf(new URL(path!, 'http://tracklime.test').searchParams));
    expect(draft).toMatchObject({ name: 'Errors per service', query });
  });

  it('has no alert for a widget that is not a query widget', () => {
    expect(widgetAlertPathOf({ type: 'trace_list', title: 'Traces', config: {} })).toBeNull();
  });
});
