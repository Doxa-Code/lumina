import type { DocsGuide } from './docs-guide';
import type { DocsLocale } from './docs-locale';
import { QUERIES_GUIDE_PT } from './queries-guide-pt';

/** Every way to ask Tracklime a question, with the exact rules each one follows. */
export const QUERIES_GUIDE: DocsGuide = {
  title: 'Queries',
  summary:
    'Every way to ask Tracklime a question: the log search, the queries behind alerts and dashboards, the Query builder and the global search.',
  sections: [
    {
      heading: 'Where you write a query',
      items: [
        'Log search: the search bar of Logs. One line of words, phrases, regular expressions and `field<operator>value` clauses.',
        'Query: a dataset, filters, a calculation and a grouping. Alerts and dashboard query widgets run it; the Query builder and "Notify me" start one.',
        'Global search: one box (⌘K / Ctrl+K) that takes an id, an email or any text to the thing it names.',
      ],
    },
    {
      heading: 'Log search: words, phrases and regular expressions',
      paragraphs: [
        'Clauses are separated by spaces, and a log is shown only when every clause holds (AND). There is no OR between clauses: put the alternatives in one regular expression with `|`.',
      ],
      code: {
        language: 'bash',
        code: [
          'timeout                     # the message or an attribute contains "timeout"',
          '"payment declined"          # the whole phrase, spaces included',
          '"say \\"hi\\""                # a backslash escapes a quote inside a phrase',
          '/timeout after \\d+ms/       # a regular expression on the message',
          '/checkout|payment/          # one word or the other',
          '-healthcheck                # a leading - excludes: no "healthcheck"',
        ].join('\n'),
      },
      items: [
        'Words and phrases ignore case. They match the message, or the text of the attributes of the log.',
        'Regular expressions use the PostgreSQL syntax, ignore case and read the message only. A pattern holds up to 200 characters and must be valid.',
        'A regular expression ends at a slash followed by a space or by the end of the search. Without one, the slash is plain text: `/checkout` looks for the text "/checkout".',
      ],
    },
    {
      heading: 'Log search: fields',
      paragraphs: [
        'A clause on a field is the field, an operator and a value, with no spaces in between: `http.status_code>=500`. A value with spaces goes in quotes: `message:"payment declined"`.',
      ],
      items: [
        '`service`: the service that wrote the log. Equal means exactly equal.',
        '`message` (also `msg` or `body`): the text of the log. Equal means it contains the value, ignoring case.',
        '`trace_id` (also `traceid` or `trace`) and `span_id` (also `spanid` or `span`): the request and the span the log was written in.',
        '`level` (also `severity`): the severity, by name or by number. See the levels below.',
        'Any other name is an attribute of the log or of its resource: `http.route`, `user.id`, `k8s.pod.name`. Names are case-insensitive for the fields above, and exact for attributes.',
        '`@` in front always reads an attribute, even one named like a field: `@service` reads an attribute called service.',
        'A name with dots also reads nested values: `order.id` finds the attribute "order.id" and also `{"order":{"id":7}}`.',
        'When the message of a log is a JSON object, its fields are searchable as attributes.',
      ],
    },
    {
      heading: 'Log search: operators',
      code: {
        language: 'bash',
        code: [
          'service:checkout            # : and = are the same: equal to',
          'service!=checkout           # not equal to',
          'http.status_code>=500       # >, >=, <, <= compare numbers, on attributes',
          'user.id:*                   # the field exists',
          'error.type!=*               # the field is missing',
          '-user.id:*                  # the same: the field is missing',
          'user.email:/@acme\\.com$/    # the field matches a regular expression',
          'http.route!=/^\\/health/     # the field does not match it',
        ].join('\n'),
      },
      items: [
        'Attribute values match exactly. Numbers and booleans also match their typed value: `http.status_code:500` finds the number 500 and the text "500"; `cache.hit:true` finds true.',
        '`>`, `>=`, `<` and `<=` need a number and work on attributes only. An attribute whose value is not a number never matches them.',
        '`*` means any value, and works with `=` (or `:`) and `!=` only. Write `"*"` in quotes to look for an asterisk.',
        'A regular expression on a field works with `=` and `!=` only, and ignores case.',
        'An excluded clause (a leading `-`, or `!=`) also keeps the logs that do not have the field at all.',
      ],
    },
    {
      heading: 'Log search: levels',
      code: {
        language: 'bash',
        code: [
          'level:error                 # error only: severity numbers 17 to 20',
          'level>=warn                 # warn, error and fatal',
          'level<info                  # trace and debug',
          'level!=debug                # everything but debug',
          'severity:17                 # one severity number',
        ].join('\n'),
      },
      items: [
        'Levels follow the OpenTelemetry severityNumber: trace 1 to 4, debug 5 to 8, info 9 to 12, warn (or warning) 13 to 16, error 17 to 20, fatal 21 to 24.',
        'A level compares by its whole range: `level>error` starts at fatal, and `level<=warn` ends at 16.',
        'A number from 1 to 24 stands for that severity number alone.',
      ],
    },
    {
      heading: 'Log search: limits and period',
      items: [
        'A search holds up to 20 clauses and 1000 characters.',
        'The period is the last hour by default, and spans at most 31 days.',
        'An invalid search does not run. The screen says why and where: a quote or a regular expression left open, a pattern that is not valid, a comparison without a number, an operator a field does not take, or a level that does not exist.',
        '"Create alert" turns a search into a logs alert. Clauses an alert cannot filter on, such as regular expressions, are pointed out.',
      ],
    },
    {
      heading: 'Log search: recipes',
      code: {
        language: 'bash',
        code: [
          'level>=error service:checkout                  # the errors of one service',
          'trace_id:4bf92f3577b34da6a3ce929d0e0e4736      # everything one request logged',
          '@user.id:42 -level:debug                       # one user, without the debug noise',
          'http.status_code>=500 http.route:/^\\/api\\//    # server errors on the API',
          '"connection refused" -service:healthcheck      # a phrase, one service left out',
          'duration_ms>1000 level>=warn                   # slow and worth a look',
        ].join('\n'),
      },
    },
    {
      heading: 'Queries: the parts',
      paragraphs: [
        'A query reads one dataset over a period, keeps the events that pass every filter, splits them into groups and turns each group into one number. An alert compares that number with its threshold; a dashboard widget draws it over time.',
      ],
      items: [
        'Dataset: traces (one event per span), logs (one per log) or metrics (one per data point).',
        'Filters: up to 20, and every one must hold.',
        'Calculation: `COUNT`, or `AVG`, `SUM`, `MIN`, `MAX`, `P50`, `P95` or `P99` of a numeric field.',
        'Group by: up to 3 fields. Without grouping, every event is in a single group.',
        'Period: the window of the alert (how many minutes before each check it reads), or the period of the dashboard.',
      ],
    },
    {
      heading: 'Queries: fields',
      items: [
        'Traces: `serviceName`, `name` (the span name), `kind` (INTERNAL, SERVER, CLIENT, PRODUCER or CONSUMER), `statusCode` (OK, ERROR or UNSET), `durationMs` and `traceId`.',
        'Logs: `serviceName`, `severityText` (the level as the SDK sent it, such as ERROR), `severityNumber` (1 to 24), `body` and `traceId`.',
        'Metrics: `serviceName`, `metricName`, `metricType` (GAUGE, COUNTER or HISTOGRAM) and `value`.',
        'Attributes: `@key` reads the attribute key of the event, or of its resource when the event does not carry it: `@http.route`, `@user.id`, `@billedDuration`. The key is read as written: `@http.route` is the attribute named "http.route".',
        'Numeric fields, the ones a calculation other than COUNT can fold: `durationMs`, `severityNumber`, `value` and any attribute. Events whose attribute is not a number are left out of the calculation.',
      ],
    },
    {
      heading: 'Queries: filter operators',
      items: [
        '`=` and `!=`: equal or not equal to the value, compared as text and case-sensitive. `!=` also keeps the events that do not have the field.',
        '`>`, `>=`, `<` and `<=`: with a number as the value they compare numbers, and events whose field is not a number are left out. With any other value they compare text.',
        '`contains`, `starts_with` and `ends_with`: ignore case. `%` and `_` in the value are taken literally.',
        '`not_contains`: ignores case, and also keeps the events that do not have the field.',
        'For errors, filter on numbers rather than names: `statusCode = ERROR` on traces, `severityNumber >= 17` on logs, whatever case the SDK wrote the level in.',
      ],
    },
    {
      heading: 'Queries: calculation and groups',
      code: {
        language: 'bash',
        code: [
          'COUNT                       # how many events',
          'P95(durationMs)             # 95th percentile of the span duration',
          'AVG(value)                  # average of the data points of a metric',
          'MAX(@billedDuration)        # the largest value of an attribute',
        ].join('\n'),
      },
      items: [
        'Percentiles are continuous: P95 is the value 95% of the events are at or below, interpolated between the two nearest events.',
        'With no events, COUNT is 0 and the other calculations have no value, so they cross no threshold.',
        'A group is named by its values joined with " / ", such as `checkout / POST /pay`. An event without one of the fields counts under (none).',
      ],
    },
    {
      heading: 'Queries: examples',
      code: {
        language: 'bash',
        code: [
          '# Failed spans per service',
          'dataset: traces',
          'filter:  statusCode = ERROR',
          'calc:    COUNT',
          'group:   serviceName',
          '',
          '# The slowest routes of checkout',
          'dataset: traces',
          'filter:  serviceName = checkout',
          'filter:  @http.route starts_with /api',
          'calc:    P95(durationMs)',
          'group:   @http.route',
          '',
          '# Error logs of one customer',
          'dataset: logs',
          'filter:  severityNumber >= 17',
          'filter:  @customer.id = 42',
          'calc:    COUNT',
          '',
          '# Memory of each pod',
          'dataset: metrics',
          'filter:  metricName = process.memory.usage',
          'calc:    MAX(value)',
          'group:   @k8s.pod.name',
        ].join('\n'),
      },
    },
    {
      heading: 'Query builder',
      paragraphs: [
        'The Query builder (Sidebar → Queries) builds a query on screen and shows its result as a table, next to the SQL it stands for. With traces as the source, the Traces tab lists the traces of the range. "Notify me" opens an alert with the same query, where every rule above applies.',
        'The builder runs a simpler engine than alerts and dashboards. What it applies today:',
      ],
      items: [
        'Traces: filters on `serviceName` (`=`, `!=`, `contains`), `name` (`=`, `contains`) and `statusCode` (`=`); grouping by `serviceName`; COUNT, AVG, SUM, MIN and MAX of the span duration.',
        'Logs: filters on `serviceName` (`=`, `contains`), `severityNumber` (`=`) and `body` (contains); grouping by `serviceName` or `severityText`; the calculation is always a count.',
        'Metrics: filters on the metric name (`=`, `contains`) and type (`=`); grouping by name; COUNT, AVG, SUM, MIN and MAX of the value.',
        'Other filters and groupings, attributes and percentiles are left out by the builder. For those, use "Notify me" and check the alert, or a query widget on a dashboard.',
        'Period: the last 15 minutes, hour, 6 hours, 24 hours, 7 days or 30 days.',
      ],
    },
    {
      heading: 'Global search',
      items: [
        'A trace id (32 hexadecimal characters) opens the trace.',
        'A span id (16 hexadecimal characters) opens the trace at that span.',
        'An email finds the end user.',
        'Any other text, from 2 to 200 characters, finds the error groups, services, requests and logs that mention it.',
      ],
    },
  ],
  related: ['logs', 'alerts', 'dashboards', 'query-builder', 'global-search'],
};

/** The guide to queries in the language it is read in. */
export function queriesGuide(locale: DocsLocale): DocsGuide {
  return locale === 'pt' ? QUERIES_GUIDE_PT : QUERIES_GUIDE;
}
