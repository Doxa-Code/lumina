import type { DocsGuide } from './docs-guide';
import type { DocsLocale } from './docs-locale';
import { MCP_GUIDE_PT } from './mcp-guide-pt';

/** How to connect an AI assistant to Tracklime through its MCP server, and what it can do there. */
export const MCP_GUIDE: DocsGuide = {
  title: 'MCP server',
  summary:
    'Connect Claude, Claude Code, Cursor, VS Code or any MCP client to Tracklime: the assistant reads your traces, logs, metrics and errors, and works with alerts, dashboards and runbooks, as you.',
  screens: [
    { slug: 'mcp-consent', caption: 'The consent screen: what the app asks for, and the choice to let it make changes.' },
    { slug: 'mcp-connected-apps', caption: 'Settings → Connected apps: the server address, the Claude Code command and the apps you connected.' },
  ],
  sections: [
    {
      heading: 'What it is',
      paragraphs: [
        'Tracklime runs a Model Context Protocol (MCP) server. An assistant connected to it calls the same operations the web app uses: it lists the errors of a project, opens a trace, searches the logs, explains an error group, creates an alert or a dashboard widget, and so on.',
        'It acts as the user who connected it, with that user’s permissions, in every organization and project the user can reach. There is no API key to copy: the app opens Tracklime, you sign in and allow it.',
      ],
    },
    {
      heading: 'The server address',
      paragraphs: [
        'One address for every client, over Streamable HTTP. Settings → Connected apps shows it with your own domain.',
        'Clients that run on someone else’s servers, such as claude.ai, reach Tracklime from the internet: an address on `localhost` only works with clients on your own machine.',
      ],
      code: { language: 'text', code: '{{origin}}/mcp' },
    },
    {
      heading: 'Connect Claude (claude.ai and Claude Desktop)',
      items: [
        'Open Settings → Connectors and choose "Add custom connector".',
        'Name it Tracklime and paste the server address.',
        'Choose Connect: Tracklime opens, you sign in if needed and choose Allow.',
        'In a conversation, turn the Tracklime connector on from the tools menu and ask away.',
      ],
    },
    {
      heading: 'Connect Claude Code',
      paragraphs: [
        'Add the server once, then run `/mcp` inside Claude Code, pick tracklime and authenticate: the browser opens the consent screen.',
      ],
      code: { language: 'bash', code: 'claude mcp add --transport http tracklime {{origin}}/mcp' },
    },
    {
      heading: 'Connect Cursor',
      paragraphs: ['Add the server to `~/.cursor/mcp.json` (every project) or `.cursor/mcp.json` (one project). Cursor asks you to sign in the first time it uses it.'],
      code: {
        language: 'json',
        code: ['{', '  "mcpServers": {', '    "tracklime": { "url": "{{origin}}/mcp" }', '  }', '}'].join('\n'),
      },
    },
    {
      heading: 'Connect VS Code',
      paragraphs: ['Add the server to `.vscode/mcp.json` in the workspace, or to your user configuration with the "MCP: Add Server" command. VS Code opens the sign in when it starts the server.'],
      code: {
        language: 'json',
        code: ['{', '  "servers": {', '    "tracklime": { "type": "http", "url": "{{origin}}/mcp" }', '  }', '}'].join('\n'),
      },
    },
    {
      heading: 'Other MCP clients',
      paragraphs: [
        'Any client that supports remote servers with OAuth connects by the address alone. It finds everything else by itself:',
      ],
      items: [
        'A call to `/mcp` without a token answers 401, with a `WWW-Authenticate` header pointing at the metadata of the server (RFC 9728).',
        'The metadata names the authorization server, whose own metadata (RFC 8414) lists the endpoints below.',
        'The client registers itself (dynamic client registration, RFC 7591), sends you to the consent screen with PKCE (S256 only), and trades the code for tokens.',
        'Scopes: `read` (always granted) and `write`. A client that asks for none gets the choice of both.',
      ],
      code: {
        language: 'text',
        code: [
          'MCP server              POST {{origin}}/mcp',
          'Resource metadata       GET  {{origin}}/.well-known/oauth-protected-resource/mcp',
          'Authorization metadata  GET  {{origin}}/.well-known/oauth-authorization-server',
          'Client registration     POST {{origin}}/oauth/register',
          'Consent screen               {{origin}}/oauth/authorize',
          'Tokens                  POST {{origin}}/oauth/token',
        ].join('\n'),
      },
    },
    {
      heading: 'What you allow',
      items: [
        'See your data: always. Traces, logs, metrics, error groups, alerts, dashboards, deployments, uptime and end users.',
        'Make changes: a checkbox on the consent screen, on unless you turn it off. It lets the app create and edit alerts, dashboards, runbooks and incidents, resolve or assign errors, and manage projects and members.',
        'A read-only connection does not even see the tools that change things; one that calls them anyway gets `INSUFFICIENT_SCOPE`. To allow changes later, connect the app again.',
        'Either way the app never does more than you can: your role in each organization and project still decides.',
      ],
    },
    {
      heading: 'The tools',
      paragraphs: [
        'Every operation of the app is a tool, named after it: `traces.list` becomes `traces_list`. Each one comes with a description, the schema of its input, and whether it only reads, changes or deletes.',
        'Most tools work inside a project and take its `projectId`. The assistant finds it with `organizations_list`, then `projects_list` with the organization id. Times are ISO 8601.',
        'Signing in and up, your account, password resets and the MCP connections themselves are not offered. A tool that fails answers with `isError` and a JSON code and message.',
      ],
      items: [
        'Requests and traces: `traces_list`, `traces_get`, `traces_stats`, `traces_slowestEndpoints`, `services_dependencies`.',
        'Logs: `logs_search`, `logs_histogram`, `logs_fields`, `logs_fieldValues`.',
        'Errors: `errors_overview`, `errors_list`, `errors_changeStatus`, `errors_assign`, `support_errorGroup`, `assistant_explainErrorGroup`.',
        'Metrics and queries: `metrics_list`, `metrics_get`, `queries_execute`.',
        'Alerts, dashboards and uptime: `alerts_list`, `alerts_save`, `alerts_silence`, `dashboards_create`, `dashboards_addWidget`, `uptime_list`.',
        'Support: `support_search`, `support_timeline`, `support_endUsers`, `runbooks_list`, `helpdesk_send`.',
        'Releases and status: `deployments_list`, `deployments_report`, `statusPages_openIncident`, `statusPages_postUpdate`.',
      ],
    },
    {
      heading: 'Things to ask',
      items: [
        '"Which errors of the checkout project started after the last deploy, and what do they have in common?"',
        '"Find the slowest endpoint of api-gateway in the last hour and show me one slow trace of it."',
        '"Search the logs for `card declined` since yesterday and group them by service."',
        '"What happened to jane@shop.com today? Write a reply for her ticket."',
        '"Create an alert when failed spans of payments go over 10 in 5 minutes, and add a widget for it to the Checkout health dashboard."',
      ],
    },
    {
      heading: 'Connected apps and revoking',
      items: [
        'Settings → Connected apps lists every app you connected, with its access (read only, or read and change), when it was connected and when it last used Tracklime.',
        'Revoke stops an app at once: its tokens stop working and it has to ask for access again.',
        'An access token lasts 1 hour and a refresh token 30 days; both are replaced at every refresh, and Tracklime keeps only their hashes.',
      ],
    },
  ],
  related: ['error-groups', 'requests', 'logs', 'alerts', 'assistant', 'team'],
};

/** The MCP guide in the language of the docs. */
export function mcpGuide(locale: DocsLocale): DocsGuide {
  return locale === 'pt' ? MCP_GUIDE_PT : MCP_GUIDE;
}
