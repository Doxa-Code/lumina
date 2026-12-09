/**
 * What each platform operation does, as the MCP tool describes it to the assistant. Every procedure of the app
 * router that the MCP server offers needs one (a test checks it), so a new feature reaches MCP with its words.
 * Times are ISO 8601; durations of spans are in milliseconds unless the field says otherwise.
 */
export const OPERATION_DESCRIPTIONS: Readonly<Record<string, string>> = {
  'auth.me': 'The signed-in user (who this connection acts as) and the organizations they belong to, with their role in each.',

  'organizations.create': 'Creates an organization with the signed-in user as its owner.',
  'organizations.list': 'The organizations of the signed-in user. Start here to find projects: then call projects_list with an organization id.',
  'organizations.listMembers': 'The members of an organization, with their role (OWNER, ADMIN, MEMBER, VIEWER).',
  'organizations.addMember': 'Adds an existing Tracklime user to an organization by email, with a role (default MEMBER).',
  'organizations.updateMemberRole': 'Changes the role of an organization member.',
  'organizations.removeMember': 'Removes a member from an organization.',
  'organizations.searchUsers': 'Finds Tracklime users by name or email to add to an organization.',

  'projects.list': 'The projects of an organization. Their ids are the projectId every project-scoped tool needs.',
  'projects.get': 'One project: name, slug, environment and data retention.',
  'projects.create': 'Creates a project in an organization.',
  'projects.update': 'Renames a project or changes its environment or data retention (days).',
  'projects.delete': 'Deletes a project and all its telemetry. Cannot be undone.',
  'projects.createApiKey': 'Creates an API key for a project (permissions ingest, read or admin). The key is shown only in this answer.',
  'projects.listApiKeys': 'The API keys of a project, by prefix, with permissions, last use and expiration.',
  'projects.deleteApiKey': 'Revokes an API key: services sending telemetry with it stop being accepted.',
  'projects.listMembers': 'The members of a project, with their role (ADMIN, EDITOR, VIEWER).',
  'projects.addMember': 'Adds an existing Tracklime user to a project by email, with a role.',
  'projects.updateMemberRole': 'Changes the role of a project member.',
  'projects.removeMember': 'Removes a member from a project.',
  'projects.searchUsers': 'Finds Tracklime users by name or email to add to a project.',
  'projects.getStorageStats': 'How much telemetry a project stores: spans, logs and metrics.',
  'projects.purgeData': 'Deletes all telemetry of a project, keeping the project. Needs the confirmation "PURGE". Cannot be undone.',

  'traces.list': 'Searches traces (root spans) by period, service, status, text and attribute filters (key=value), newest first, paginated by limit and offset.',
  'traces.get': 'One trace by its 32-hex trace id: every span with timing, status, attributes and events (the waterfall).',
  'traces.services': 'The services that sent spans in a period (by default the last 24 hours), with request count, error rate and latency.',
  'traces.slowestEndpoints': 'The endpoints (span names) with the highest latency in a period, by default the last 24 hours.',
  'traces.errorEndpoints': 'The endpoints (span names) that fail the most in a period, by default the last 24 hours.',
  'traces.recentErrors': 'The latest spans that ended with status ERROR.',
  'traces.stats': 'Request count, error count and latency percentiles over time, in buckets of the given interval.',
  'spans.logs': 'The logs emitted inside one span (by trace id and span id).',
  'services.dependencies': 'The service map of a period: which service calls which, with call count, errors and latency of each edge.',

  'logs.list': 'Lists logs by period, service, minimum severity number, trace id, text and attribute filters (key=value), paginated by limit and offset.',
  'logs.get': 'One log record by id, with its attributes and resource.',
  'logs.search':
    'Searches logs with the Tracklime log query language: free text, "phrases", /regex/, field:value, @attribute:value, level>=warn, numeric comparisons, AND/OR/NOT. Paginated by cursor, newest first.',
  'logs.histogram': 'How many logs match a log query over time, by severity, for a chart.',
  'logs.fieldValues': 'The most frequent values of one field among the logs that match a log query.',
  'logs.fields': 'The fields and attributes the logs of a period have, to build log queries.',
  'logs.alertFilters': 'Turns a log query into the filters of an alert on the logs dataset (to create an alert from a search).',
  'logs.dropRules': 'The drop rules of the project: logs of a service, a node or with a field that are discarded at ingestion.',
  'logs.addDropRule': 'Adds a drop rule: logs of a service (kind service), a host (kind node), or the field with that key (kind field) are discarded at ingestion.',
  'logs.removeDropRule': 'Removes a drop rule.',

  'errors.overview': 'The error groups at a glance: counts by status, the busiest groups and who they are assigned to.',
  'errors.list': 'The error groups (errors with the same signature), filtered by status, service and text, sorted by last seen, first seen or events, 20 per page.',
  'errors.sync': 'Groups the latest error spans into error groups now (it also runs on its own).',
  'errors.changeStatus': 'Marks error groups as active, ignored or resolved.',
  'errors.assign': 'Assigns error groups to an organization member, or unassigns them (null).',
  'errors.merge': 'Merges error groups into a target group: their occurrences count in the target from then on.',

  'queries.execute':
    'Runs an ad-hoc aggregation over traces, logs or metrics: aggregation (count, avg, p95...) of a field, grouped by fields, with filters and a time range such as "1h" or "24h".',
  'queries.save': 'Saves a query of the query builder with a name.',
  'queries.list': 'The saved queries of the project.',
  'queries.get': 'One saved query, with its configuration.',
  'queries.delete': 'Deletes a saved query.',

  'metrics.list': 'The metrics the project receives (OTLP), by name, type and time range, with their latest value.',
  'metrics.get': 'The series of one metric by name over a time range such as "1h" or "24h".',
  'metrics.stats': 'How many metrics and data points the project has.',
  'metrics.types': 'The metric types present in the project (gauge, sum, histogram...).',

  'alerts.list': 'The alerts of the project, filtered by state, severity, enabled and text.',
  'alerts.get': 'One alert: its query, threshold, window, frequency, channels and state.',
  'alerts.check': 'Previews an alert definition without saving it: the series, the value of each group and whether it would trigger now.',
  'alerts.save':
    'Creates (no id) or changes an alert: a query on traces, logs or metrics (filters, calculation such as COUNT or P95(@duration), group by), a threshold, the window and frequency in minutes, and the notification channels.',
  'alerts.delete': 'Deletes an alert.',
  'alerts.enable': 'Turns an alert on: it is checked at its frequency again.',
  'alerts.disable': 'Turns an alert off: it is no longer checked.',
  'alerts.acknowledge': 'Acknowledges a firing alert, with an optional message.',
  'alerts.silence': 'Silences an alert for a number of minutes: it keeps being checked but does not notify.',
  'alerts.stats': 'How many alerts are firing, triggered and resolved in a period.',
  'alerts.listChannels': 'The notification channels of the project (Slack, email, webhook, PagerDuty, Opsgenie).',
  'alerts.createChannel': 'Creates a notification channel. config holds the settings of its type, e.g. {"webhookUrl": ...} for Slack, {"url": ...} for webhook, {"recipients": [...]} for email, {"routingKey": ...} for PagerDuty, {"apiKey": ...} for Opsgenie.',
  'alerts.updateChannel': 'Renames a notification channel, changes its settings or turns it on or off.',
  'alerts.deleteChannel': 'Deletes a notification channel.',
  'alerts.testChannel': 'Sends a test notification through a channel.',

  'dashboards.list': 'The dashboards the user can see in the project: their own and the ones shared with the team.',
  'dashboards.get': 'One dashboard with its widgets and their layout.',
  'dashboards.create': 'Creates an empty dashboard.',
  'dashboards.describe': 'Renames a dashboard or changes its description.',
  'dashboards.changeVisibility': 'Makes a dashboard private to its owner or shared with the team.',
  'dashboards.duplicate': 'Copies a dashboard with its widgets under a new name.',
  'dashboards.remove': 'Deletes a dashboard.',
  'dashboards.addWidget': 'Adds a widget to a dashboard: a chart of a query, a metric series or stat, a trace list, a log stream, an alert list or markdown.',
  'dashboards.changeWidget': 'Changes the title, description or configuration of a widget.',
  'dashboards.removeWidget': 'Removes a widget from a dashboard.',
  'dashboards.arrangeWidgets': 'Moves and resizes the widgets of a dashboard (grid positions x, y, w, h).',
  'dashboards.widgetData': 'The data a widget shows, over a range such as 1h, 24h or 7d.',

  'support.timeline':
    'What an end user (by id or email) or a browser session went through in a period: requests and logs, newest first, with a summary of failures and services.',
  'support.endUsers': 'The end users of the observed application seen lately, with their requests and failures.',
  'support.search': 'Global search: a trace id, span id, email or text, answered with the traces, end users, error groups, services, requests and logs it names.',
  'support.errorGroup': 'An error group with its latest occurrence: end user, browser session, release and stack trace.',

  'deployments.list': 'The deployments (versions that went out) of each service, with the failures after each.',
  'deployments.report': 'Records a deployment of a service: version, commit, environment and when it went out (default now).',

  'browser.recording': 'The session recording (rrweb events) of a browser session.',
  'browser.sourceMaps': 'The source maps uploaded for each release of the web application.',
  'browser.symbolicate': 'Turns a minified JavaScript stack trace of a release into the original sources, with the uploaded source maps.',

  'uptime.list': 'The uptime monitors of the project, with their state, uptime and latest check.',
  'uptime.checks': 'The latest checks of one uptime monitor: status code, latency and failures.',
  'uptime.save': 'Creates (no id) or changes an uptime monitor: URL, expected status range, interval, timeout, notification channels and whether it shows on the status page.',
  'uptime.delete': 'Deletes an uptime monitor.',

  'statusPages.settings': 'The public status page of the project: slug, title, description and whether it is published.',
  'statusPages.save': 'Sets up the public status page: slug, title, description and published.',
  'statusPages.incidents': 'The incidents of the status page, open and resolved, with their updates.',
  'statusPages.openIncident': 'Opens an incident on the status page (impact degraded or outage) with its first message.',
  'statusPages.postUpdate': 'Posts an update to an incident: investigating, identified, monitoring or resolved.',
  'statusPages.public': 'What the public status page with this slug shows: components, uptime and incidents.',

  'runbooks.list': 'The runbooks of the project: how to handle kinds of errors.',
  'runbooks.save': 'Creates (no id) or changes a runbook: title, markdown body, and the error text and service whose error groups it applies to.',
  'runbooks.delete': 'Deletes a runbook.',
  'runbooks.forErrorGroup': 'The runbooks to read for an error group: pinned ones first, then the ones whose rule matches it.',
  'runbooks.pin': 'Pins a runbook to an error group, or unpins it.',

  'helpdesk.integration': 'The help desk webhook of the project: URL, whether it is on, and the signing secret.',
  'helpdesk.saveIntegration': 'Sets the help desk webhook URL, turns it on or off, or rotates its signing secret.',
  'helpdesk.tickets': 'The help desk tickets linked to an error group.',
  'helpdesk.link': 'Links an existing help desk ticket (by URL) to an error group.',
  'helpdesk.send': 'Sends an error group to the help desk webhook, opening a ticket, with an optional note.',

  'assistant.status': 'Whether the AI assistant of Tracklime is set up on this server.',
  'assistant.explainErrorGroup': 'Asks the Tracklime assistant to explain an error group: likely cause, impact and next steps, from its occurrences and runbooks.',
  'assistant.summarizeTimeline': 'Asks the Tracklime assistant to summarize what an end user or browser session went through in a period.',
};
