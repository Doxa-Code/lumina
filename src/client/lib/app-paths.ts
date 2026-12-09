/** The public homepage, open to everyone. */
export const LANDING_PATH = '/';

/** The first screen of the app after signing in: the health of the services of the current project. */
export const OVERVIEW_PATH = '/overview';

/** The signed-in user's own profile and password. */
export const ACCOUNT_PATH = '/account';

/** Questions about the current project, answered by the assistant from the project's data. */
export const ASSISTANT_PATH = '/assistant';

/** The end users seen lately, and the timeline of one of them. */
export const END_USERS_PATH = '/end-users';
export const endUserPath = (identifier: string) => `${END_USERS_PATH}/${encodeURIComponent(identifier)}`;

/** The timeline (and recording) of one browser session. */
export const browserSessionPath = (sessionId: string) => `/sessions/${encodeURIComponent(sessionId)}`;

export const tracePath = (traceId: string) => `/traces/${traceId}`;

/** The versions that went out, with the failures after each. */
export const DEPLOYMENTS_PATH = '/deployments';

/** The public docs, open to everyone, outside the app: how to send telemetry to Tracklime. */
export const DOCS_PATH = '/docs';

/** How to instrument a service with OpenTelemetry, language by language. */
export const INSTRUMENTATION_DOCS_PATH = '/docs/instrumentation';

/** Every kind of query: the log search, the queries of alerts and dashboards, the Query builder and the global search. */
export const QUERIES_DOCS_PATH = '/docs/queries';

/** How to connect an AI assistant to Tracklime through its MCP server. */
export const MCP_DOCS_PATH = '/docs/mcp';

/** How to send telemetry and recordings from a web application. */
export const BROWSER_SDK_PATH = '/docs/browser';

/** One page per feature of Tracklime, and the list of them. */
export const FEATURE_DOCS_PATH = '/docs/features';
export const FEATURE_DOC_PATH = '/docs/features/:slug';
export const featureDocPath = (slug: string) => `${FEATURE_DOCS_PATH}/${slug}`;

export const UPTIME_PATH = '/uptime';
export const STATUS_PAGE_SETTINGS_PATH = '/status-page';
export const RUNBOOKS_PATH = '/runbooks';

/** The public status page of a project, open to anyone. */
export const PUBLIC_STATUS_PATH = '/status/:slug';

/** Everything the support team needs to act on an error group: runbooks, help desk and assistant. */
export const ERROR_GROUP_PATH = '/error-groups/:errorGroupId';
export const errorGroupPath = (errorGroupId: string) => `/error-groups/${errorGroupId}`;

/** The keys services and browsers send telemetry with. */
export const API_KEYS_PATH = '/settings/api-keys';

/** The project's help desk webhook and the API a help desk reads an end user from. */
export const HELPDESK_SETTINGS_PATH = '/settings/helpdesk';

/** The assistants and IDEs the user connected over MCP. */
export const CONNECTED_APPS_PATH = '/settings/connected-apps';
