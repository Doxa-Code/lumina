import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Command,
  Database,
  FileText,
  HeartPulse,
  Home,
  Key,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Network,
  Rocket,
  Search,
  Server,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import type { DocsLocale } from './docs-locale';
import { FEATURE_DOCS_PT, FEATURE_GROUP_TITLES_PT } from './feature-docs-pt';

/** The groups the features are listed under, in the order they are listed. */
export const FEATURE_GROUPS = ['Observe', 'Investigate', 'Alert and report', 'Support', 'Project'] as const;
export type FeatureGroup = (typeof FEATURE_GROUPS)[number];

/** Written in a code sample where the address the docs are served from goes. */
export const ORIGIN_PLACEHOLDER = '{{origin}}';

export interface FeatureDocSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  code?: { language: string; code: string };
}

export interface FeatureDoc {
  slug: string;
  title: string;
  /** A shorter name for the docs menu, when the title would not fit in one line of it. */
  navTitle?: string;
  group: FeatureGroup;
  icon: LucideIcon;
  /** One sentence: what the feature is for. */
  summary: string;
  /** Where the feature lives in the app, as the sidebar names it. */
  whereInApp: string;
  sections: FeatureDocSection[];
  /** Slugs of the features worth reading next. */
  related: string[];
}

/** The words of a feature page, in one language: what changes from one language to another. */
export interface FeatureDocText {
  title: string;
  /** A shorter name for the docs menu, when the title would not fit in one line of it. */
  navTitle?: string;
  summary: string;
  whereInApp: string;
  /** One per section of the English page, in the same order; one without code takes the code of the English section. */
  sections: FeatureDocSection[];
}

/** One page of docs per feature of Tracklime, in English. */
export const FEATURE_DOCS: FeatureDoc[] = [
  {
    slug: 'overview',
    title: 'Overview',
    group: 'Observe',
    icon: Home,
    summary: 'The first screen after signing in: how the services of the current project are doing right now.',
    whereInApp: 'Sidebar → Overview',
    sections: [
      {
        heading: 'What you see',
        items: [
          'System health, total requests, error rate and average latency of the project.',
          'The endpoints with the highest average latency and the endpoints that fail the most.',
          'The most recent errors, each one leading to the request that raised it.',
        ],
      },
      {
        heading: 'Before the first data arrives',
        paragraphs: [
          'A project with no telemetry shows the three steps to get started: create an API key, instrument your application and wait for the data. Data shows up within seconds of the first export.',
        ],
      },
    ],
    related: ['services', 'requests', 'errors'],
  },
  {
    slug: 'services',
    title: 'Services',
    group: 'Observe',
    icon: Server,
    summary: 'Every service that sends telemetry, with the health of each one.',
    whereInApp: 'Sidebar → Services',
    sections: [
      {
        heading: 'What a service is',
        paragraphs: [
          'A service is whatever emits spans, named by the service.name attribute of the OpenTelemetry resource. There is nothing to register: a service appears the first time it sends a span.',
        ],
      },
      {
        heading: 'What you see',
        items: [
          'Spans and error rate of each service.',
          'Average and p99 latency, so a slow service stands out from a busy one.',
          'A health summary of the whole project.',
        ],
      },
      {
        heading: 'Tips',
        items: [
          'Set service.version on the resource: Tracklime then detects each new version as a deployment.',
          'Use one service.name per deployable unit, not per instance. Instances are told apart by host.name or k8s.pod.name.',
        ],
      },
    ],
    related: ['service-map', 'requests', 'deployments'],
  },
  {
    slug: 'service-map',
    title: 'Service map',
    group: 'Observe',
    icon: Network,
    summary: 'Which services call which, drawn from real traffic rather than from a diagram that got old.',
    whereInApp: 'Sidebar → Service Map',
    sections: [
      {
        heading: 'How it is drawn',
        paragraphs: [
          'A call between services is a span whose parent span belongs to another service: the service of the parent called the service of the child. A service calling itself does not count.',
          'Each arrow goes from the caller to the callee and is thicker the more calls it carries. The map reads a period of up to 7 days.',
        ],
      },
      {
        heading: 'Inspecting a service',
        items: [
          'Click a service to list what it calls and who calls it.',
          'Each dependency shows the number of calls, the share that failed (the callee span ended with ERROR) and the average duration.',
        ],
      },
      {
        heading: 'When an arrow is missing',
        paragraphs: [
          'Arrows need the trace context to travel between services. Make sure both sides use OpenTelemetry instrumentation that propagates the traceparent header, and that the calling service creates a client span for the call.',
        ],
      },
    ],
    related: ['services', 'requests'],
  },
  {
    slug: 'requests',
    title: 'Requests and traces',
    group: 'Observe',
    icon: Activity,
    summary: 'Follow one request through every service it touches, span by span, with the time each step took.',
    whereInApp: 'Sidebar → Requests',
    sections: [
      {
        heading: 'The list',
        paragraphs: [
          'Each row is one request, that is one trace counted by its root span, with its timestamp (UTC), entry point, number of spans, duration and issues. A request failed when any of its spans ended with ERROR.',
          'Click a row to open the trace right below it, without leaving the list. The trace you opened stays in the URL, so the link can be shared.',
        ],
      },
      {
        heading: 'The trace',
        items: [
          'Waterfall: every span on a timeline, to see what ran in parallel and what waited.',
          'Tree: the spans as a top-down graph, one card per span with the icon of its technology, linked to its parent. Spans with errors are red. Drag, zoom and fit to screen from the corner of the canvas.',
          'Click a span to open its details: attributes, events, the logs emitted inside it, and its downstream.',
        ],
      },
      {
        heading: 'Logs and downstream of a span',
        items: [
          'Logs: the logs written inside the span (same trace id and span id), oldest first.',
          'Downstream: how many spans ran below it, the services they touched, how many failed, where the failure started and which one was the slowest. One click opens that span.',
        ],
      },
    ],
    related: ['logs', 'errors', 'service-map'],
  },
  {
    slug: 'logs',
    title: 'Logs',
    group: 'Observe',
    icon: FileText,
    summary: 'Search every log of the project by text, regular expression or any attribute, and jump to the request that wrote it.',
    whereInApp: 'Sidebar → Logs',
    sections: [
      {
        heading: 'The search bar',
        paragraphs: [
          'Every clause of a search applies at the same time. A search holds up to 20 clauses and 1000 characters; an invalid one shows where the mistake is.',
        ],
        code: {
          language: 'bash',
          code: [
            'timeout                    # the message contains the word',
            '"payment declined"         # the message contains the phrase',
            '/timeout \\d+ms/            # regular expression on the message',
            'http.status_code>=500      # compare any field or attribute',
            '@user.id:42                # @ forces an attribute',
            'order.id:*                 # the field exists',
            'error.type!=*              # the field is missing',
            'user.email:/@acme\\.com$/  # a field against a regular expression',
            'level>=warn                # severity',
            '-service:healthcheck       # a leading - excludes',
          ].join('\n'),
        },
      },
      {
        heading: 'Fields',
        items: [
          'A field is service, message, trace_id, span_id, level or any attribute of the log or of its resource.',
          'A key with dots also reads nested values: order.id reads {"order":{"id":7}}.',
          'Structured logs: when the message is a JSON object, its fields become searchable attributes. An attribute sent with the log wins over a field of the same name.',
          'Levels follow the OpenTelemetry severityNumber: trace, debug, info, warn, error and fatal.',
        ],
      },
      {
        heading: 'Reading the results',
        items: [
          'Period: from 15 minutes to 30 days, or a range of dates. The default is the last hour; the longest is 31 days.',
          'Histogram: the logs of the search over time, split by level. Click a bar to zoom into it.',
          'Fields panel: the most common values of each field, with buttons to include or exclude a value.',
          'Live mode: the list and the histogram refresh every 3 seconds.',
          'A log written inside a span links to its trace.',
        ],
      },
      {
        heading: 'From a search to an alert',
        paragraphs: [
          '"Create alert" opens a logs alert with the filters of the search, grouped by service. Parts of the search an alert cannot filter on, such as regular expressions, are pointed out.',
        ],
      },
    ],
    related: ['data-retention', 'alerts', 'requests'],
  },
  {
    slug: 'metrics',
    title: 'Metrics',
    group: 'Observe',
    icon: BarChart3,
    summary: 'The OpenTelemetry metrics your services export, as time series.',
    whereInApp: 'Sidebar → Metrics',
    sections: [
      {
        heading: 'What you see',
        items: [
          'Every metric received, with its type (gauge, counter, histogram or summary) and a sparkline.',
          'A chart of the data points of a metric over 15 minutes, 1 hour, 6 hours, 24 hours or 7 days, and how its values are distributed.',
          'A summary of the data points: total points, points in the range and when the metric was last seen.',
        ],
      },
      {
        heading: 'Sending metrics',
        paragraphs: [
          'Export OTLP metrics to /v1/metrics with an API key that can ingest. The instrumentation guides show the metric reader for each language.',
        ],
      },
    ],
    related: ['dashboards', 'alerts'],
  },
  {
    slug: 'errors',
    title: 'Errors',
    group: 'Observe',
    icon: AlertTriangle,
    summary: 'Exceptions grouped by kind, with how often they happen, who handles them and the requests that hit them.',
    whereInApp: 'Sidebar → Errors',
    sections: [
      {
        heading: 'How errors are grouped',
        paragraphs: [
          'An error occurrence is a span that ended with status ERROR. Its type and message come from the exception event or from the exception.* attributes of the span.',
          'Occurrences with the same service, type and message, once the parts that change every time (ids, timestamps, numbers) are taken out, are the same error: an error group.',
        ],
      },
      {
        heading: 'The screen',
        items: [
          'The total of errors in the last 24 hours, the change against the 24 hours before, and an hourly histogram.',
          'Active, Ignored and Resolved tabs, each with its count.',
          'Filter by service, search by text, and sort by last seen, first seen or number of events.',
          'Each error shows its 24-hour histogram and its assignee.',
          'The tab, filters, order and page stay in the URL.',
        ],
      },
      {
        heading: 'Acting on errors',
        items: [
          'Select several errors to resolve, ignore, reopen or merge them.',
          'Merge: the selected errors move into the one with the most events, and their future occurrences count there.',
          'Assign an error to a member of the organization.',
          '"Notify me" starts an alert with the query of the screen.',
          'Open an error to reach its error group page, with the people it hit, runbooks, help desk and assistant.',
        ],
      },
    ],
    related: ['error-groups', 'runbooks', 'alerts'],
  },
  {
    slug: 'query-builder',
    title: 'Query builder',
    group: 'Investigate',
    icon: Search,
    summary: 'Ask your own questions of traces, logs and metrics: filter, aggregate and group, then read the result.',
    whereInApp: 'Sidebar → Queries',
    sections: [
      {
        heading: 'Building a query',
        items: [
          'Data source: traces, logs or metrics.',
          'Filters on any field, with an operator.',
          'Aggregation: count, average, sum, minimum, maximum or a percentile of a field.',
          'Group by one or more fields, and pick the time range and the limit.',
        ],
      },
      {
        heading: 'Reading the result',
        items: [
          'The results as a table, and the SQL the query runs.',
          'With traces as the source, the Traces tab lists the traces of the query range, which open inside their row. Service, status and name filters apply to it; the others are pointed out.',
          '"Notify me" turns the query into an alert.',
        ],
      },
    ],
    related: ['dashboards', 'alerts'],
  },
  {
    slug: 'dashboards',
    title: 'Dashboards',
    group: 'Investigate',
    icon: LayoutDashboard,
    summary: 'The boards your team looks at every morning, built from queries, metrics, lists and notes.',
    whereInApp: 'Sidebar → Dashboards',
    sections: [
      {
        heading: 'Widgets',
        items: [
          'Query: a line, area or bar chart of a query (dataset, filters, calculation and grouping), the same query an alert runs.',
          'Metric: a time series or a single number of a metric.',
          'Lists: recent traces, a log stream or the alerts of the project.',
          'Text: notes in Markdown.',
          'Drag widgets to arrange the grid; the layout is saved when a widget moves.',
        ],
      },
      {
        heading: 'Period and drill-down',
        items: [
          'Every widget reads the period of the dashboard: 15 minutes, 1, 6, 12 or 24 hours (the default), 7 or 30 days. The period stays in the URL, so a shared link shows the same period.',
          'Click a point of a query widget to open the traces or logs of that interval, with the filters of the query and the values of the group of the point.',
          '"Create alert" in the menu of a query widget starts an alert with its query.',
        ],
      },
      {
        heading: 'Sharing',
        items: [
          'A dashboard is private (only its owner sees it) or shared with the team (every member of the project sees and edits it).',
          'Only the owner changes the visibility. A team dashboard offers a button to copy its link.',
          'Duplicate a dashboard into a private copy of your own.',
        ],
      },
    ],
    related: ['query-builder', 'alerts', 'metrics'],
  },
  {
    slug: 'global-search',
    title: 'Global search',
    group: 'Investigate',
    icon: Command,
    summary: 'One box that takes a trace id, a span id, an email or any text to the thing it names.',
    whereInApp: 'Header → search box, or ⌘K / Ctrl+K anywhere in the app',
    sections: [
      {
        heading: 'What it recognizes',
        items: [
          'A trace id (32 hexadecimal characters) opens the trace.',
          'A span id (16 hexadecimal characters) opens the trace at that span.',
          'An email finds the end user.',
          'Any other text (2 to 200 characters) finds error groups, services, requests and logs that mention it.',
        ],
      },
      {
        heading: 'Tip',
        paragraphs: [
          'Paste the id or email of a support ticket straight into the search: it is the fastest way from a complaint to what happened.',
        ],
      },
    ],
    related: ['end-users', 'requests', 'errors'],
  },
  {
    slug: 'alerts',
    title: 'Alerts',
    group: 'Alert and report',
    icon: Bell,
    summary: 'Be told when a number crosses the line: any query over traces, logs or metrics, checked every few minutes.',
    whereInApp: 'Settings → Alerts & Notifications, and "Notify me" or "Create alert" on Errors, Logs, Queries and Dashboards',
    sections: [
      {
        heading: 'What an alert is',
        items: [
          'A query: the dataset (traces, logs or metrics), filters, grouping and a calculation. A field written @key reads the attribute key of the event or of its resource.',
          'A calculation turns the events of a group into a number: count, avg, sum, min, max, p50, p95 or p99 of a numeric field, written like MAX(@billedDuration).',
          'A threshold: a comparison (>, >=, <, <=, =, !=) and a number, tested against the value of each group.',
          'A window (how many minutes before the check the query reads) and a frequency (how often it is checked), each from 1 minute to 1 day.',
        ],
      },
      {
        heading: 'Checking before saving',
        paragraphs: [
          '"Check alert" runs the definition before you save it and shows whether it would fire, with a chart of each group and the band of the threshold.',
        ],
      },
      {
        heading: 'When it fires',
        items: [
          'Each check passes or fires: it fires when any group crosses the threshold. With no events, count is 0 and the other calculations have no value.',
          'The alert tells its notification channels when it starts firing.',
          'The alert page shows the latest checks, the history and whether the alert is on.',
        ],
      },
      {
        heading: 'Notification channels',
        paragraphs: [
          'Channels are where alerts and uptime monitors send their notices: Slack, email, webhook, PagerDuty or Opsgenie. Set them up once under Notification Channels and pick them on each alert.',
        ],
      },
    ],
    related: ['uptime', 'dashboards', 'logs'],
  },
  {
    slug: 'uptime',
    title: 'Uptime',
    group: 'Alert and report',
    icon: HeartPulse,
    summary: 'Tracklime requests your URLs every few minutes and tells you when one goes down and when it comes back.',
    whereInApp: 'Sidebar → Uptime',
    sections: [
      {
        heading: 'A monitor',
        items: [
          'An http(s) URL requested with GET every 1 to 60 minutes, with a timeout of 1 to 30 seconds.',
          'It is up when it answers in time with a status in the expected range (200 to 399 by default).',
          'Each check records whether it passed, the status, the response time and, when it failed, why: timeout, connection refused or unexpected status.',
        ],
      },
      {
        heading: 'Down and back up',
        items: [
          'A monitor is pending until its first check, down after 2 failed checks in a row, and up again on the first check that passes.',
          'Going down and recovering notify the channels of the monitor, the same channels alerts use.',
          'One bar per day (UTC) shows the share of checks that passed over the last 30 days; grey means no checks.',
        ],
      },
      {
        heading: 'On the status page',
        paragraphs: ['Mark a monitor to be shown and it becomes a component of the public status page, without its URL.'],
      },
    ],
    related: ['status-page', 'alerts'],
  },
  {
    slug: 'status-page',
    title: 'Status page',
    group: 'Alert and report',
    icon: Megaphone,
    summary: 'A public page for your customers: the health of what you run and the incidents you tell them about.',
    whereInApp: 'Sidebar → Status page',
    sections: [
      {
        heading: 'The page',
        items: [
          'Once published, anyone reads it at /status/<address>, without signing in. Each project has one.',
          'The address is unique: 3 to 60 lowercase letters, digits and hyphens.',
          'It shows the uptime monitors marked to be shown, with 90 days of uptime, and the incidents.',
          'The overall status at the top is outage when a component is down or an outage incident is open, degraded when a degraded incident is open, and operational otherwise.',
        ],
      },
      {
        heading: 'Incidents',
        items: [
          'An incident has a title, an impact (degraded or outage) and updates.',
          'Each update carries a message and the new status: investigating, identified, monitoring or resolved.',
          'An incident ends with a resolved update and takes no updates after it.',
        ],
      },
    ],
    related: ['uptime'],
  },
  {
    slug: 'deployments',
    title: 'Deployments',
    group: 'Alert and report',
    icon: Rocket,
    summary: 'Each version you ship, and whether failures started after it.',
    whereInApp: 'Sidebar → Deployments',
    sections: [
      {
        heading: 'Where deployments come from',
        items: [
          'Detected: telemetry arrives with a service.version never seen before. The deployment is placed at the first span of that version.',
          'Reported: CI (or a member, on the screen) reports the version, with an optional commit, environment and description. Reporting a version already detected completes it.',
        ],
        code: {
          language: 'bash',
          code: `curl -X POST ${ORIGIN_PLACEHOLDER}/v1/deployments \\
  -H "x-api-key: $TRACKLIME_API_KEY" \\
  -H "content-type: application/json" \\
  -d '{"serviceName":"checkout","version":"'"$VERSION"'","commitSha":"'"$GIT_SHA"'","environment":"production"}'`,
        },
      },
      {
        heading: 'Impact of a deployment',
        items: [
          'Compares the share of failed requests in the hour before and the hour after the deployment: worse, better, no change, or not enough traffic (fewer than 20 requests on one side).',
          'A change counts when it moves by at least 2 points and 50%.',
          'Lists the error groups of the service first seen in the hour after it.',
        ],
      },
      {
        heading: 'Source maps',
        paragraphs: [
          'The source maps uploaded for each release of a web application are listed on the same screen. See the Browser SDK guide to upload them from CI.',
        ],
      },
    ],
    related: ['errors', 'services'],
  },
  {
    slug: 'end-users',
    title: 'End users and browser sessions',
    navTitle: 'End users',
    group: 'Support',
    icon: Users,
    summary: 'From a support ticket to what that person went through: their requests, errors, logs and, optionally, a recording.',
    whereInApp: 'Sidebar → End users',
    sections: [
      {
        heading: 'Who an end user is',
        paragraphs: [
          'An end user is a person using the application you observe, not a user of Tracklime. Telemetry names them by the enduser.id, user.id, enduser.email or user.email attribute, in that order. The Browser SDK sets them with Tracklime.setUser.',
        ],
      },
      {
        heading: 'The timeline',
        items: [
          'Find an end user by id or email, or pick one seen lately.',
          'Their timeline shows requests and logs, newest first, with a summary: first and last seen, requests, failures, error logs and services touched.',
          'The period is the last 7 days by default, up to 31. It shows up to 200 requests and 200 logs.',
          'Filter by attribute with key=value; numbers and booleans match typed values (status=500 finds the number 500).',
        ],
      },
      {
        heading: 'Browser sessions',
        items: [
          'A browser session is one visit to your web application, identified by session.id, sent by the Browser SDK.',
          'Its page shows the same timeline for that visit, plus the replay when the session was recorded.',
          'Recordings are optional (recordSessions) and mask every input; mark more with the tracklime-mask and tracklime-block classes.',
          'Errors sent by the browser carry the last 30 actions before them (navigations, clicks, requests, console messages).',
        ],
      },
    ],
    related: ['error-groups', 'assistant', 'help-desk'],
  },
  {
    slug: 'error-groups',
    title: 'Error group page',
    group: 'Support',
    icon: AlertTriangle,
    summary: 'Everything the support team needs to act on an error: who it hit, the stack, the runbooks, the help desk and the assistant.',
    whereInApp: 'Errors → open an error',
    sections: [
      {
        heading: 'What it shows',
        items: [
          'The latest occurrence: the end user, the browser session, the release and the stack trace. Browser stacks are read through the source maps of the release.',
          'The runbooks that match the error, pinned ones first.',
          'The help desk tickets about it, and the button to send it to your help desk.',
          'The assistant, when it is turned on, to explain the error.',
        ],
      },
    ],
    related: ['errors', 'runbooks', 'help-desk', 'assistant'],
  },
  {
    slug: 'runbooks',
    title: 'Runbooks',
    group: 'Support',
    icon: BookOpen,
    summary: 'How your team handles each kind of error, shown right next to the errors it applies to.',
    whereInApp: 'Sidebar → Runbooks',
    sections: [
      {
        heading: 'A runbook',
        items: [
          'Steps in Markdown: what to check, who to call, how to fix it.',
          'A rule: an error text (found in the type or title of the error group, ignoring case; 3 to 200 characters) and/or a service. Every error group the rule matches shows the runbook.',
          'A runbook without a rule only shows where it is pinned.',
        ],
      },
      {
        heading: 'Pinning',
        paragraphs: ['Pin a runbook to an error group by hand from the error group page. Pinned runbooks show before the ones matched by a rule.'],
      },
    ],
    related: ['error-groups', 'assistant'],
  },
  {
    slug: 'help-desk',
    title: 'Help desk',
    group: 'Support',
    icon: LifeBuoy,
    summary: 'Open tickets in any help desk that takes webhooks, and show the end user’s timeline next to them.',
    whereInApp: 'Settings → Help desk',
    sections: [
      {
        heading: 'Sending an error group',
        items: [
          'Set the webhook of your help desk (Zendesk, Freshdesk, Intercom, your own). It must be https; http only on localhost.',
          '"Send to help desk" posts the error group as JSON: the latest occurrence, your note and links back to Tracklime.',
          'Any 2xx answer is accepted. A ticketUrl (or url) in the answer becomes the link of the ticket.',
          'A ticket opened elsewhere can also be linked by hand.',
        ],
      },
      {
        heading: 'Checking the signature',
        paragraphs: [
          'Each request carries X-Tracklime-Signature: sha256=<HMAC-SHA256 of the body>, signed with the secret of the integration (whsec_...). Rotating the secret makes the old one stop working at once.',
        ],
      },
      {
        heading: 'Context API',
        paragraphs: ['Your help desk can read the timeline of an end user to show it beside the ticket, with an API key that can read. The default period is 7 days, up to 31.'],
        code: {
          language: 'bash',
          code: `curl ${ORIGIN_PLACEHOLDER}/v1/end-users/jane@shop.com/context \\
  -H "x-api-key: $TRACKLIME_READ_KEY"`,
        },
      },
    ],
    related: ['error-groups', 'end-users', 'api-keys'],
  },
  {
    slug: 'assistant',
    title: 'Assistant',
    group: 'Support',
    icon: Bot,
    summary: 'A language model that explains an error group or sums up what an end user went through.',
    whereInApp: 'Error group page and end user / browser session timelines',
    sections: [
      {
        heading: 'What it does',
        items: [
          'Explain an error group: what happened, the likely cause and the next steps, from the facts of the group, its stack and its runbooks.',
          'Summarize a timeline: what the end user (or the session) did, what went wrong and what to tell them, over the period on screen.',
        ],
      },
      {
        heading: 'Safety',
        paragraphs: [
          'Telemetry goes to the model as data. Text that came from the users of your application is never followed as an instruction.',
        ],
      },
      {
        heading: 'Availability',
        paragraphs: ['The assistant shows only when the server has a language model configured. Without one, its buttons are hidden.'],
      },
    ],
    related: ['error-groups', 'end-users', 'runbooks'],
  },
  {
    slug: 'api-keys',
    title: 'API keys',
    group: 'Project',
    icon: Key,
    summary: 'The keys your applications and tools use to send telemetry to a project, or to read from it.',
    whereInApp: 'Sidebar → API Keys',
    sections: [
      {
        heading: 'Permissions',
        items: [
          'Send telemetry (ingest): for OTLP exporters, the Browser SDK, source maps and deployments. Ingest keys may sit in a browser, so they never read.',
          'Read data (read): for servers, such as a help desk reading the context of an end user.',
        ],
      },
      {
        heading: 'Using a key',
        paragraphs: ['Send the key in the x-api-key header, or as Authorization: Bearer <key>. The key is shown once, when it is created: copy it then.'],
        code: {
          language: 'bash',
          code: [
            `OTEL_EXPORTER_OTLP_ENDPOINT=${ORIGIN_PLACEHOLDER}`,
            'OTEL_EXPORTER_OTLP_PROTOCOL=http/json',
            'OTEL_EXPORTER_OTLP_HEADERS=x-api-key=<your API key>',
          ].join('\n'),
        },
      },
    ],
    related: ['team', 'data-retention'],
  },
  {
    slug: 'data-retention',
    title: 'Data retention and drop rules',
    navTitle: 'Data retention',
    group: 'Project',
    icon: Database,
    summary: 'How long a project keeps its logs, traces and metrics, and what it throws away before storing.',
    whereInApp: 'Settings → Data retention',
    sections: [
      {
        heading: 'Retention',
        items: [
          'Choose how many days the project keeps its logs, traces and metrics, from 1 to 365.',
          'Data older than that is deleted every day at 03:30 UTC.',
          'The screen shows how much the project stores.',
        ],
      },
      {
        heading: 'Drop rules',
        paragraphs: ['Drop rules run at ingestion, before anything is stored, so dropped data never counts. Up to 50 per project.'],
        items: [
          'Drop the logs of a service.',
          'Drop the logs of a node (the host.name or k8s.node.name resource attribute).',
          'Remove a field from every log.',
        ],
      },
    ],
    related: ['logs', 'api-keys'],
  },
  {
    slug: 'team',
    title: 'Organizations, projects and team',
    navTitle: 'Team and projects',
    group: 'Project',
    icon: UsersRound,
    summary: 'How Tracklime splits your data, and who can see it.',
    whereInApp: 'Header → organization and project selectors; Settings → Team',
    sections: [
      {
        heading: 'Organizations and projects',
        items: [
          'An organization holds your team and its projects. Switch organizations from the header.',
          'A project holds telemetry: traces, logs, metrics and everything built on them. API keys belong to a project, so the key decides where the data goes.',
          'An organization always has at least one project: deleting the last one creates a new "Production".',
          'Deleting a project deletes its telemetry too.',
        ],
      },
      {
        heading: 'Team',
        paragraphs: ['Add members to the organization from Settings → Team. Members can be assigned to error groups and share dashboards with the team.'],
        items: [
          'Owner: full control over the organization and all its projects.',
          'Admin: manages members and every project setting.',
          'Member: views and edits project data.',
          'Viewer: read-only access to project data.',
        ],
      },
    ],
    related: ['api-keys', 'dashboards'],
  },
];

/** A feature page in the language it is read in. */
function localized(feature: FeatureDoc, locale: DocsLocale): FeatureDoc {
  if (locale === 'en') return feature;
  const text = FEATURE_DOCS_PT[feature.slug];
  if (!text) return feature;
  return {
    ...feature,
    navTitle: undefined,
    ...text,
    sections: text.sections.map((section, index) => ({ ...section, code: section.code ?? feature.sections[index]?.code })),
  };
}

export function featureDocBySlug(slug: string | undefined, locale: DocsLocale = 'en'): FeatureDoc | null {
  const feature = FEATURE_DOCS.find((candidate) => candidate.slug === slug);
  return feature ? localized(feature, locale) : null;
}

/** The features of a group, in the order they are listed. */
export function featureDocsOf(group: FeatureGroup, locale: DocsLocale = 'en'): FeatureDoc[] {
  return FEATURE_DOCS.filter((feature) => feature.group === group).map((feature) => localized(feature, locale));
}

/** The longest name the docs menu shows in one line, in characters. */
export const DOCS_NAV_MAX_LENGTH = 22;

/** The longest group title the docs menu shows in one line, in characters: spaced out capitals take more room. */
export const DOCS_NAV_GROUP_MAX_LENGTH = 19;

/** The name of a feature in the docs menu: short enough for one line. */
export const featureNavTitle = (feature: FeatureDoc): string => feature.navTitle ?? feature.title;

/** The name of a group of features, in the language it is read in. */
export function featureGroupTitle(group: FeatureGroup, locale: DocsLocale): string {
  return locale === 'pt' ? FEATURE_GROUP_TITLES_PT[group] : group;
}

/** A code sample pointed at the address the docs are served from. */
export function featureDocCode(code: string, origin: string): string {
  return code.replaceAll(ORIGIN_PLACEHOLDER, origin);
}
