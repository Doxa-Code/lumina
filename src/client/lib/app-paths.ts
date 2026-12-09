/** The public homepage, open to everyone. */
export const LANDING_PATH = '/';

/** The first screen of the app after signing in: the health of the services of the current project. */
export const OVERVIEW_PATH = '/overview';

/** The signed-in user's own profile and password. */
export const ACCOUNT_PATH = '/account';

/** The end users seen lately, and the timeline of one of them. */
export const END_USERS_PATH = '/end-users';
export const endUserPath = (identifier: string) => `${END_USERS_PATH}/${encodeURIComponent(identifier)}`;

/** The timeline (and recording) of one browser session. */
export const browserSessionPath = (sessionId: string) => `/sessions/${encodeURIComponent(sessionId)}`;

export const tracePath = (traceId: string) => `/traces/${traceId}`;

/** The versions that went out, with the failures after each. */
export const DEPLOYMENTS_PATH = '/deployments';

/** How to send telemetry and recordings from a web application. */
export const BROWSER_SDK_PATH = '/docs/browser';

export const UPTIME_PATH = '/uptime';
export const STATUS_PAGE_SETTINGS_PATH = '/status-page';
export const RUNBOOKS_PATH = '/runbooks';

/** The public status page of a project, open to anyone. */
export const PUBLIC_STATUS_PATH = '/status/:slug';

/** Everything the support team needs to act on an error group: runbooks, help desk and assistant. */
export const ERROR_GROUP_PATH = '/error-groups/:errorGroupId';
export const errorGroupPath = (errorGroupId: string) => `/error-groups/${errorGroupId}`;

/** The project's help desk webhook and the API a help desk reads an end user from. */
export const HELPDESK_SETTINGS_PATH = '/settings/helpdesk';

/** The assistants and IDEs the user connected over MCP. */
export const CONNECTED_APPS_PATH = '/settings/connected-apps';
