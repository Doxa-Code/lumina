import { describe, expect, it } from 'vitest';
import { alertFiltersOf } from './log-alert-filters';
import { LogQuery } from './log-query';

const translate = (text: string) => {
  const query = LogQuery.parse(text);
  if (!query.ok) throw new Error(query.error.code);
  return alertFiltersOf(query.value);
};

describe('alertFiltersOf', () => {
  it('turns words and log fields into the filters of a logs alert', () => {
    expect(translate('declined -retry service:checkout trace_id:abc message:paid')).toEqual({
      filters: [
        { field: 'body', operator: 'contains', value: 'declined' },
        { field: 'body', operator: 'not_contains', value: 'retry' },
        { field: 'serviceName', operator: '=', value: 'checkout' },
        { field: 'traceId', operator: '=', value: 'abc' },
        { field: 'body', operator: 'contains', value: 'paid' },
      ],
      untranslated: [],
    });
  });

  it('reads attributes as @key, inverting the operator of an excluded clause', () => {
    expect(translate('http.status_code>=500 -user.id:42 -duration<3').filters).toEqual([
      { field: '@http.status_code', operator: '>=', value: '500' },
      { field: '@user.id', operator: '!=', value: '42' },
      { field: '@duration', operator: '>=', value: '3' },
    ]);
  });

  it('turns a level into a range of severity numbers', () => {
    expect(translate('level:error').filters).toEqual([
      { field: 'severityNumber', operator: '>=', value: '17' },
      { field: 'severityNumber', operator: '<=', value: '20' },
    ]);
    expect(translate('level>=warn').filters).toEqual([{ field: 'severityNumber', operator: '>=', value: '13' }]);
  });

  it('lists the clauses an alert cannot express', () => {
    expect(translate('/time.?out/ user.id:* -level:debug span_id:x').untranslated).toEqual(['/time.?out/', 'user.id:*', '-level:debug', 'span_id:x']);
  });
});
