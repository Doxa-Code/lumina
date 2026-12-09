import type { DocsGuide } from './docs-guide';

/** The MCP guide in Portuguese: the same sections as the English one, in the same order. */
export const MCP_GUIDE_PT: DocsGuide = {
  title: 'Servidor MCP',
  summary:
    'Conecte o Claude, o Claude Code, o Cursor, o VS Code ou qualquer cliente MCP ao Tracklime: o assistente lê seus traces, logs, métricas e erros, e trabalha com alertas, dashboards e runbooks, como você.',
  screens: [
    { slug: 'mcp-consent', caption: 'A tela de consentimento: o que o app pede, e a escolha de deixá-lo fazer mudanças.' },
    { slug: 'mcp-connected-apps', caption: 'Settings → Connected apps: o endereço do servidor, o comando do Claude Code e os apps que você conectou.' },
  ],
  sections: [
    {
      heading: 'O que é',
      paragraphs: [
        'O Tracklime tem um servidor Model Context Protocol (MCP). Um assistente conectado a ele chama as mesmas operações que o app web usa: lista os erros de um projeto, abre um trace, busca nos logs, explica um grupo de erros, cria um alerta ou um widget de dashboard, e assim por diante.',
        'Ele age como o usuário que o conectou, com as permissões desse usuário, em toda organização e projeto que ele alcança. Não há chave de API para copiar: o app abre o Tracklime, você entra e permite.',
      ],
    },
    {
      heading: 'O endereço do servidor',
      paragraphs: [
        'Um endereço para todos os clientes, por Streamable HTTP. Settings → Connected apps mostra o endereço com o seu domínio.',
        'Clientes que rodam nos servidores de outra empresa, como o claude.ai, chegam ao Tracklime pela internet: um endereço em `localhost` só funciona com clientes na sua própria máquina.',
      ],
      code: { language: 'text', code: '{{origin}}/mcp' },
    },
    {
      heading: 'Conectar o Claude (claude.ai e Claude Desktop)',
      items: [
        'Abra Settings → Connectors e escolha "Add custom connector".',
        'Dê o nome Tracklime e cole o endereço do servidor.',
        'Escolha Connect: o Tracklime abre, você entra se precisar e escolhe Allow.',
        'Numa conversa, ligue o conector do Tracklime no menu de ferramentas e pergunte.',
      ],
    },
    {
      heading: 'Conectar o Claude Code',
      paragraphs: [
        'Adicione o servidor uma vez, depois rode `/mcp` dentro do Claude Code, escolha tracklime e autentique: o navegador abre a tela de consentimento.',
      ],
      code: { language: 'bash', code: 'claude mcp add --transport http tracklime {{origin}}/mcp' },
    },
    {
      heading: 'Conectar o Cursor',
      paragraphs: ['Adicione o servidor em `~/.cursor/mcp.json` (todos os projetos) ou em `.cursor/mcp.json` (um projeto). O Cursor pede para você entrar na primeira vez que o usa.'],
      code: {
        language: 'json',
        code: ['{', '  "mcpServers": {', '    "tracklime": { "url": "{{origin}}/mcp" }', '  }', '}'].join('\n'),
      },
    },
    {
      heading: 'Conectar o VS Code',
      paragraphs: ['Adicione o servidor em `.vscode/mcp.json` no workspace, ou na sua configuração de usuário com o comando "MCP: Add Server". O VS Code abre o login quando inicia o servidor.'],
      code: {
        language: 'json',
        code: ['{', '  "servers": {', '    "tracklime": { "type": "http", "url": "{{origin}}/mcp" }', '  }', '}'].join('\n'),
      },
    },
    {
      heading: 'Outros clientes MCP',
      paragraphs: ['Qualquer cliente que aceite servidores remotos com OAuth se conecta só com o endereço. O resto ele descobre sozinho:'],
      items: [
        'Uma chamada a `/mcp` sem token responde 401, com um header `WWW-Authenticate` apontando os metadados do servidor (RFC 9728).',
        'Os metadados indicam o servidor de autorização, cujos próprios metadados (RFC 8414) listam os endpoints abaixo.',
        'O cliente se registra sozinho (registro dinâmico de clientes, RFC 7591), manda você à tela de consentimento com PKCE (só S256) e troca o código por tokens.',
        'Escopos: `read` (sempre concedido) e `write`. Um cliente que não pede nenhum recebe a escolha dos dois.',
      ],
      code: {
        language: 'text',
        code: [
          'Servidor MCP            POST {{origin}}/mcp',
          'Metadados do recurso    GET  {{origin}}/.well-known/oauth-protected-resource/mcp',
          'Metadados da autoriz.   GET  {{origin}}/.well-known/oauth-authorization-server',
          'Registro do cliente     POST {{origin}}/oauth/register',
          'Tela de consentimento        {{origin}}/oauth/authorize',
          'Tokens                  POST {{origin}}/oauth/token',
        ].join('\n'),
      },
    },
    {
      heading: 'O que você permite',
      items: [
        'Ver seus dados: sempre. Traces, logs, métricas, grupos de erros, alertas, dashboards, deploys, uptime e usuários finais.',
        'Fazer mudanças: uma caixa na tela de consentimento, marcada a menos que você a desmarque. Deixa o app criar e editar alertas, dashboards, runbooks e incidentes, resolver ou atribuir erros, e gerenciar projetos e membros.',
        'Uma conexão só de leitura nem vê as tools que mudam coisas; se chamar uma mesmo assim, recebe `INSUFFICIENT_SCOPE`. Para permitir mudanças depois, conecte o app de novo.',
        'Nos dois casos o app nunca faz mais do que você pode: o seu papel em cada organização e projeto continua decidindo.',
      ],
    },
    {
      heading: 'As tools',
      paragraphs: [
        'Cada operação do app é uma tool com o nome dela: `traces.list` vira `traces_list`. Cada uma vem com uma descrição, o schema da entrada e se ela só lê, muda ou apaga.',
        'A maioria das tools trabalha dentro de um projeto e recebe o `projectId` dele. O assistente o encontra com `organizations_list` e depois `projects_list` com o id da organização. Datas em ISO 8601.',
        'Login e cadastro, a sua conta, a redefinição de senha e as próprias conexões MCP não são oferecidos. Uma tool que falha responde com `isError` e um código e uma mensagem em JSON.',
      ],
      items: [
        'Requisições e traces: `traces_list`, `traces_get`, `traces_stats`, `traces_slowestEndpoints`, `services_dependencies`.',
        'Logs: `logs_search`, `logs_histogram`, `logs_fields`, `logs_fieldValues`.',
        'Erros: `errors_overview`, `errors_list`, `errors_changeStatus`, `errors_assign`, `support_errorGroup`, `assistant_explainErrorGroup`.',
        'Métricas e queries: `metrics_list`, `metrics_get`, `queries_execute`.',
        'Alertas, dashboards e uptime: `alerts_list`, `alerts_save`, `alerts_silence`, `dashboards_create`, `dashboards_addWidget`, `uptime_list`.',
        'Suporte: `support_search`, `support_timeline`, `support_endUsers`, `runbooks_list`, `helpdesk_send`.',
        'Deploys e status: `deployments_list`, `deployments_report`, `statusPages_openIncident`, `statusPages_postUpdate`.',
      ],
    },
    {
      heading: 'O que perguntar',
      items: [
        '"Quais erros do projeto de checkout começaram depois do último deploy, e o que eles têm em comum?"',
        '"Ache o endpoint mais lento do api-gateway na última hora e me mostre um trace lento dele."',
        '"Busque nos logs `card declined` desde ontem e agrupe por serviço."',
        '"O que aconteceu com jane@shop.com hoje? Escreva uma resposta para o ticket dela."',
        '"Crie um alerta quando os spans com falha de payments passarem de 10 em 5 minutos, e adicione um widget dele ao dashboard Checkout health."',
      ],
    },
    {
      heading: 'Apps conectados e revogação',
      items: [
        'Settings → Connected apps lista todo app que você conectou, com o acesso (só leitura, ou leitura e mudanças), quando foi conectado e quando usou o Tracklime pela última vez.',
        'Revoke para um app na hora: os tokens dele deixam de funcionar e ele precisa pedir acesso de novo.',
        'Um access token dura 1 hora e um refresh token 30 dias; os dois são trocados a cada refresh, e o Tracklime guarda só o hash deles.',
      ],
    },
  ],
  related: ['error-groups', 'requests', 'logs', 'alerts', 'assistant', 'team'],
};
