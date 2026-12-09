# Changelog

Todas as mudanças relevantes do Tracklime ficam registradas aqui. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [SemVer](https://semver.org/lang/pt-BR/).

## [1.4.2] - 2026-12-09

### Removido

- As tabelas `spans`, `logs` e `metrics` do Postgres: a telemetria mora só no ClickHouse desde a 1.4.0, e os últimos 30 dias já foram copiados e conferidos. Isso libera o espaço que elas ocupavam no Postgres.
- O script de cópia do Postgres para o ClickHouse (`dist/copy-telemetry.cjs`), que só servia para a migração.

### Deploy

- A migração `0014_drop_telemetry_tables` roda no boot e apaga as três tabelas. Não tem volta: o que não foi copiado para o ClickHouse se perde.

## [1.4.1] - 2026-12-09

### Corrigido

- Lotes grandes de telemetria (mais de cerca de 10 MB depois de convertidos) eram recusados no caminho até o ClickHouse e se perdiam. Agora cada lote vai em partes de até 4 MB. Isso também destrava a cópia dos últimos 30 dias do Postgres, que parava no primeiro lote.

### Deploy

- Depois do deploy, rodar no container a cópia que ficou pendente na 1.4.0: `/app/docker-passron.sh node dist/copy-telemetry.cjs 30`.

## [1.4.0] - 2026-12-09

### Adicionado

- Assistente do projeto: a nova tela Assistant (item na barra lateral) responde perguntas sobre o projeto em linguagem natural. Ele consulta traces, logs, métricas, erros e alertas como o próprio membro, só no projeto aberto, e mostra quais consultas fez. A conversa fica no navegador, por projeto, e recomeça em "New conversation". Também está disponível como ferramenta no servidor MCP (`assistant_ask`). Sem a configuração do Azure AI, a tela avisa que o assistente não está configurado.
- Tabelas e blocos de código no texto em Markdown (respostas do assistente e explicações) ganharam estilo próprio.

### Alterado

- Spans, logs e métricas passam a ser guardados no ClickHouse, um banco feito para telemetria, e não mais no Postgres, que fica só com os cadastros (projetos, grupos de erro, alertas, dashboards etc.). Todas as telas, os alertas, a busca de suporte, a retenção e as ferramentas MCP leem de lá. Na prática: listas, buscas, resumos e gráficos mais rápidos, e excluir ou limpar os dados de um projeto deixa de levar minutos.
- A retenção apaga de uma vez, por projeto e tipo, a telemetria mais antiga que os dias do projeto, todo dia às 03:30 UTC.
- O Query Builder calcula como as consultas dos alertas: agrupa por qualquer campo escolhido (inclusive `attributes.<chave>`), soma, média, mínimo, máximo e percentis sobre o campo informado, e os filtros valem para todos os campos.
- A busca de logs por expressão regular segue a sintaxe RE2: não aceita lookahead (`(?=...)`) nem referências a grupos anteriores.
- Os percentis dos resumos de serviços e endpoints (p95, p99) passam a ser aproximados; os dos alertas continuam exatos.
- Nos filtros por atributo, quando o evento e o recurso têm a mesma chave, vale o valor do evento.
- Os intervalos de 5 e 15 minutos das estatísticas de traces agrupam de fato em 5 e 15 minutos (antes agrupavam por minuto).

### Removido

- A agregação de dependências entre serviços que rodava a cada 10 minutos: gravava uma tabela que nenhuma tela lia. O mapa de serviços continua calculado a partir dos spans.

### Deploy

- O servidor só sobe com `CLICKHOUSE_URL`, `CLICKHOUSE_USER` e `CLICKHOUSE_PASSWORD` (já no cofre de produção do Passron). No boot ele cria o banco e as tabelas de telemetria no ClickHouse.
- Logo depois do deploy, as telas mostram só a telemetria recebida pela versão nova. Para trazer os últimos 30 dias guardados no Postgres, rodar no container: `/app/docker-passron.sh node dist/copy-telemetry.cjs 30`. Pode rodar de novo sem duplicar nada.
- As tabelas `spans`, `logs` e `metrics` continuam no Postgres até a cópia ser conferida; uma versão seguinte as apaga.

## [1.3.2] - 2026-12-09

### Corrigido

- O tipo de cada span (`kind`) era gravado uma posição adiante do real: requisições recebidas apareciam como CLIENT, spans internos como SERVER, chamadas de saída como PRODUCER, e consumidores de fila como INTERNAL. O receptor OTLP lia o número como se começasse em 0 (INTERNAL), mas no OTLP o 0 é "não especificado" e o INTERNAL é 1. Filtros, alertas e widgets com `kind`, e as cores do flame graph, passam a ver o tipo certo.

### Deploy

- A migração `0013` corrige os spans já guardados no boot, antes de o servidor subir (cerca de 1,8 milhão de linhas em 09/12). Os spans gravados como INTERNAL ficam assim: entre eles estão os CONSUMER antigos, que não dá para separar dos que vieram sem tipo.
- Spans recebidos pela versão anterior depois que a migração rodar (enquanto as duas versões convivem no deploy) ficam com o tipo deslocado.

## [1.3.1] - 2026-12-09

### Corrigido

- O sistema todo ficava lento ao abrir a tela de erros: para agrupar os erros, o servidor lia para a memória todos os spans com erro já guardados e travava as outras requisições enquanto contava. Agora o banco conta as ocorrências iguais e o servidor só junta os totais.
- Spans e métricas nunca eram apagados, só os logs, e o banco crescia sem parar. A retenção do projeto passa a valer para logs, traces e métricas, apagando em lotes todo dia às 03:30 UTC. A tela de retenção e os docs dizem isso.
- A Overview e a tela de Services liam todo o histórico de spans do projeto a cada abertura. Agora mostram as últimas 24 horas, e as telas dizem isso. O filtro por serviço em Requests passou a respeitar o período escolhido.

### Alterado

- A aplicação carrega mais rápido: as respostas vão comprimidas, o navegador guarda os arquivos da aplicação entre visitas e cada tela só é baixada quando é aberta. O que a primeira tela baixa caiu de 1,77 MB para cerca de 170 KB.
- Depois de um deploy, uma aba aberta antes dele recarrega sozinha quando precisa de uma tela que mudou, em vez de dar erro.
- As listas de métricas e de requests e os resumos de endpoints ganharam índices próprios no banco.
- O mapa de dependências entre serviços não lê mais a tabela inteira de spans a cada 10 minutos.

### Deploy

- A migração `0012` cria dois índices (`metrics_project_time_idx` e `spans_project_root_time_idx`) no boot, antes de o servidor subir: a aplicação responde 502 até ela terminar.
- A primeira execução da retenção (03:30 UTC) apaga de uma vez os spans e métricas guardados além da retenção de cada projeto. Não há como recuperá-los depois.

## [1.3.0] - 2026-12-09

### Corrigido

- Em Metrics, o valor "Current" de cada métrica era o último ponto de qualquer métrica do projeto (a duração P95 aparecia com o valor da memória, e a tendência com +146197298%). Agora é o último ponto da própria métrica no período.
- Em Metrics, os valores seguem a unidade: bytes em KB, MB ou GB, `ms` e `s` como duração e números grandes abreviados (11.59K). Cards, painel, tabela e eixo do gráfico não estouram mais, e o resumo dos pontos fica em uma coluna no celular.
- Queries salvas sem um projeto escolhido respondiam erro 500; agora pedem o projeto como as outras telas.
- No atalho Cmd+K, a busca abria e, ao mesmo tempo, a tela ia para Queries. Agora o atalho só abre a busca.
- Na Overview, os links de um serviço abriam Requests sem filtrar pelo serviço. Agora abrem já filtrados.
- Na sidebar, Settings ficava aceso junto com API Keys. Agora só o item da página atual fica aceso.
- O checkbox marcado não mostrava o check. Agora fica preenchido com a cor da plataforma, com o check dentro (ou um traço quando só parte está marcada).
- Os selects de Settings, Query Builder e Service Map, e o checkbox de Channels, eram os controles nativos do navegador. Agora seguem o visual da plataforma.
- Nos blocos de código, uma URL dentro de uma string aparecia cortada e com um marcador `__PLACEHOLDER_n__` no lugar.
- Os eventos de cada erro eram somados de novo toda vez que a tela de erros abria. Agora são recontados a partir das ocorrências.

### Alterado

- A cor da marca passou a ser verde-limão (`#a8e840`): logo, favicon, destaques da aplicação e o botão do e-mail de redefinição de senha.
- As páginas internas ganharam um cabeçalho único: título, descrição e ações sempre no mesmo lugar, com uma linha embaixo; as páginas de Settings mostram de onde vêm. O conteúdo ocupa a largura toda da tela, também em Settings e Account.
- A Overview foi redesenhada: os quatro números principais em destaque, com uma linha de contexto (serviços, spans, erros); uma faixa "Needs attention" com os serviços acima de 1% de erros; e listas de endpoints, erros recentes e serviços em linhas clicáveis, com uma barra que compara cada endpoint com o pior.
- Services mostra cada serviço com o estado de saúde e quando foi visto pela última vez, e a tabela de resumo usa a tabela da plataforma.
- Alerts, Metrics e Channels mostram os números do topo no mesmo formato da Overview.
- A sidebar separa os itens em grupos (visão geral, investigação, usuários e entregas). No celular, o cabeçalho esconde o nome da organização e o botão "New query", para o projeto continuar legível.
- Saudável, degradado e fora do ar seguem a mesma regra em todas as telas (até 1% de erros, até 5%, acima disso) e usam as cores do tema, inclusive nos nós do Service Map.
- Quem pede ao sistema menos movimento não vê mais animações de pulsar, girar e deslizar.
- Login, cadastro e reset de senha ganharam um layout em duas colunas: o formulário à esquerda e, em telas largas, o globo 3D da homepage girando à direita, com as requisições correndo entre os serviços.
- A fonte da plataforma passou a ser Poppins (aplicação, homepage, docs e status page). Código e dados de máquina (blocos de código, logs, stack traces, JSON e chaves) continuam em fonte monoespaçada.
- O preto da aplicação passou a ser `#131415` (fundo, sidebar, texto sobre a cor primária, favicon e os pontos do logo). Cards, popovers e áreas `muted` subiram um pouco para continuar destacados sobre o fundo.
- Os docs (exemplos de instrumentação e Browser SDK) viraram um site público em `/docs`, fora da aplicação e sem login, com o cabeçalho da homepage. Na aplicação, o item "Docs" da sidebar abre o site numa aba nova, e os exemplos usam o endereço do servidor em vez de `localhost:3000`.
- A lista de source maps enviados saiu da página do Browser SDK e foi para Deployments.
- No detalhe do trace, a visão "Tree" mostra os spans como um grafo de cima para baixo: um card por span com o ícone da tecnologia, ligado ao span pai por setas, sobre um fundo pontilhado que dá para arrastar. Zoom, travar e ajustar à tela ficam no canto do canvas, e clicar num span abre o detalhe ao lado. Spans com erro aparecem em vermelho. A árvore não recolhe mais subárvores.
- Na tela Requests, clicar num trace abre o grafo dentro da própria lista, logo abaixo da linha, em vez de trocar de página; o botão no canto do grafo leva à página do trace. O trace aberto fica na URL. A lista passa a mostrar Timestamp (UTC), Entry, Spans, Duration e Issues.
- A imagem de produção roda no Node 24 e traz a CLI do Passron. Com `PASSRON_TOKEN` no ambiente, a migração e o servidor sobem dentro do `passron gateway`, que entrega as credenciais do projeto `tracklime/production`. Sem o token, o app sobe como antes, com as variáveis do Dokploy.
- Em desenvolvimento, as credenciais ficam no Passron (`tracklime/development`) e o `.env` guarda só placeholders: rode o app e os testes de integração com `passron run -- <comando>`.
- A tela de logs foi refeita em volta da busca: barra de busca com ajuda da sintaxe, períodos de 15 minutos a 30 dias (ou um intervalo de datas), histograma por nível em que um clique numa barra dá zoom, painel de campos com os valores mais comuns e botões para incluir ou excluir cada um, e paginação para logs mais antigos. Links antigos com `serviceName`, `severity`, `search` e `attr` continuam abrindo a mesma busca.
- A página de retenção diz que os logs passam a ser apagados todo dia às 03:30 UTC, de acordo com a retenção do projeto, e que traces e métricas ainda não são apagados.

### Adicionado

- Guia de queries em `/docs/queries`: a busca de logs (palavras, frases, regex, campos, operadores, níveis e receitas), as queries de alertas e dashboards, o que o Query builder aplica hoje e a busca global.
- Guia do servidor MCP em `/docs/mcp`: como conectar Claude (claude.ai e Desktop), Claude Code, Cursor, VS Code e outros clientes, o que cada permissão libera, as tools e exemplos de perguntas, com prints do consentimento e de Connected apps.
- Docs para assistentes de IA: `/llms.txt` (índice), `/llms-full.txt` (todos os docs num arquivo) e uma versão `.md` de cada página (por exemplo, `/docs/queries.md` e `/docs/features/logs.md`).
- Cada página de feature dos docs mostra um print da tela no app; um clique abre a imagem inteira.
- Docs em português: um seletor EN/PT no cabeçalho de `/docs` troca todo o conteúdo (features, queries, instrumentação e Browser SDK). Na primeira visita, o idioma segue o do navegador; depois, vale a última escolha. Os nomes do menu cabem numa linha só nos dois idiomas.
- Ao passar o mouse (ou focar pelo teclado) num ícone da sidebar, o nome do item aparece ao lado.
- Servidor MCP em `/mcp`: assistentes como Claude Code e Claude Desktop se conectam ao Tracklime e usam tudo que a plataforma oferece (traces, logs, métricas, erros, alertas, dashboards, uptime, runbooks, suporte e o resto), agindo como o usuário que conectou e só nos projetos dele. A conexão é por OAuth (registro dinâmico do app, PKCE e tela de consentimento em `/oauth/authorize`): o usuário escolhe se o app só lê ou também faz mudanças. Em Settings → Connected apps ficam o endereço do servidor, o comando para o Claude Code e a lista dos apps conectados, com a opção de revogar cada um.
- Página Account (`/account`), aberta pelo menu do avatar no cabeçalho: o usuário troca o nome, o e-mail (com a senha atual; o e-mail não pode ser de outra conta) e a senha (com a atual). Trocar a senha encerra as outras sessões; a de quem trocou continua.
- Uma página de docs para cada feature em `/docs/features`: o que ela faz, onde fica no app e como usar, com exemplos (busca de logs, deploys pela CI, API de contexto do help desk) e links para as features relacionadas. `/docs` abre a lista de todas, agrupadas.
- Página de cada grupo de erros, aberta pela lista de erros ou pela busca global: a ocorrência mais recente com o usuário final, a sessão do navegador, a release e a pilha; os runbooks que valem para o erro (dá para fixar outros); os tickets do help desk; e o assistente.
- Help desk: configure em Settings › Help desk o webhook do seu help desk. "Send to help desk" envia o grupo de erros como JSON assinado (`X-Tracklime-Signature`, HMAC-SHA256), com links de volta ao Tracklime, e mostra o ticket que o help desk responder. Um ticket aberto à mão pode ser ligado pelo link.
- API de contexto: `GET /v1/end-users/:identifier/context`, com uma chave de API `read`, responde o que o usuário final passou (7 dias por padrão). Na tela de API Keys dá para escolher entre chave `ingest` e `read`.
- Assistente (Azure AI): explica um grupo de erros e resume a linha do tempo de um usuário final ou de uma sessão, para o atendimento. Só aparece quando `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` e `AZURE_OPENAI_MODEL` estão configurados.
- Uptime: monitores HTTP checados a cada minuto, com o uptime de 90 dias; quando um monitor cai (2 falhas seguidas) ou volta, os canais de notificação dele são avisados.
- Status page pública em `/status/<endereço>`: os monitores escolhidos e os incidentes, com atualizações, que a equipe publica.
- Runbooks: passos em Markdown que aparecem com os grupos de erros cujo texto ou serviço casam com a regra, ou onde forem fixados.
- SDK de navegador (`/sdk/browser.js`): erros, requisições e logs da aplicação web, com usuário e sessão; source maps para ler a pilha original; gravação da sessão, com replay na página da sessão.
- Deploys: `POST /v1/deployments` (ou a versão nova vista nos spans) registra cada versão, e a tela Deployments mostra requisições, falhas e erros novos depois de cada uma.
- Usuários finais e sessões do navegador: a linha do tempo de requisições e logs de uma pessoa ou de uma visita, com filtros por atributo (`chave=valor`) e links que guardam período e filtros.
- Busca global (⌘K): um trace id, span id, e-mail ou texto leva direto ao trace, usuário final, grupo de erros, serviço, requisição ou log.
- Dashboards no estilo da Baselime: widget de query, que desenha em linha, área ou barras a mesma query dos alertas (dataset, filtros, cálculo e agrupamento) no período do dashboard (15 minutos a 30 dias, na URL). Clicar num ponto do gráfico abre os traces ou logs daquele intervalo e grupo, e "Create alert" no menu do widget começa um alerta com a query dele. Um dashboard é privado do dono ou compartilhado com o time; só o dono troca, e quando é do time dá para copiar o link.
- Alertas sobre uma query: escolha o dataset (traces, logs ou métricas), filtros, agrupamento e o cálculo (contagem, média, soma, mínimo, máximo ou percentis de uma coluna ou de um atributo `@chave`), o threshold, a janela e a frequência. "Check alert" mostra antes de salvar se o alerta dispararia, com o gráfico de cada grupo e a faixa do threshold. A página do alerta mostra os últimos checks, o histórico e se o alerta está ligado. Os alertas são checados a cada minuto e avisam os canais quando começam a disparar.
- Botão "Notify me" no Query Builder e na tela de erros: abre um alerta novo já com a query.
- Service map com as dependências entre serviços: uma seta de quem chama para quem é chamado, mais grossa quanto mais chamadas. Clicar num serviço lista o que ele chama e quem o chama, com chamadas, porcentagem de erros e latência média no período.
- Logs do span: no detalhe de um span, a aba Logs mostra os logs emitidos dentro dele (mesmo trace id e span id), do mais antigo ao mais novo.
- Downstream do span: no detalhe de um span, quantos spans vieram abaixo dele, os serviços que eles tocam, quantos falharam, onde a falha começou e qual foi o mais lento; um clique abre esse span.
- Tela de erros nova: card com o total de erros das últimas 24 horas, a variação contra as 24 horas anteriores e um histograma por hora; abas Active, Ignored e Resolved com contagem; filtro por serviço e busca; seleção de vários erros para resolver, ignorar, reabrir ou juntar; ordenação por última vez vista, primeira vez vista ou eventos; histograma de 24 horas e responsável em cada erro; paginação. Aba, filtros, ordem e página ficam na URL.
- Juntar erros: os erros selecionados passam para o que tem mais eventos, e as ocorrências futuras deles contam lá.
- Atribuir um erro a um membro da organização.
- Aba "Traces" no Query Builder, quando a fonte é traces: lista os traces do intervalo da query, que também abrem dentro da linha. Filtros de serviço (igual), status (igual) e nome (contém) valem; os outros são avisados na tela.
- Linguagem de busca de logs: texto livre, frases entre aspas, regex entre barras (`/timeout \d+/`), qualquer campo ou atributo, inclusive aninhado (`http.status:>=500`, `@user.id:42`), existência do campo (`@order_id:*`), nível (`level:>=warn`) e negação com `-`. Uma busca inválida mostra onde está o erro.
- Modo ao vivo na tela de logs: a lista e o histograma se atualizam a cada 3 segundos.
- Logs estruturados: o corpo em JSON vira atributos pesquisáveis, e valores aninhados do OTLP viram objetos.
- Regras de descarte na ingestão, na página de retenção: descartar os logs de um serviço ou de um nó (`host.name` ou `k8s.node.name`), ou tirar um campo de todos os logs antes de gravar.
- Retenção aplicada aos logs: todo dia, os logs mais antigos que a retenção do projeto são apagados.
- "Create alert" na tela de logs: abre um alerta de logs já com os filtros da busca, agrupado por serviço. As partes da busca que um alerta não sabe filtrar (regex, existência de campo) são avisadas.

### Deploy

- **Migrações aplicadas no boot** (`drizzle-kit migrate`): `0006` acrescenta `merged_fingerprints` a `error_groups`; `0007` cria índices GIN nos atributos de `logs` e `spans` e um índice por projeto e span id (em bases grandes, pode demorar no primeiro boot); `0008` cria `alert_checks` e acrescenta `window_minutes` aos alertas; `0009` cria as tabelas do centro de suporte (deploys, source maps, gravações, uptime, status page, runbooks e help desk); `0010` cria as regras de descarte de logs; `0011` cria os clientes OAuth, códigos de autorização e conexões MCP. Todas só criam tabelas, colunas ou índices.
- **Storage:** source maps e gravações de sessão ficam num MinIO de produção (Dokploy, `tracklime/production`, API em `https://s3.tracklime.io`, bucket `tracklime`). As variáveis `S3_*` já estão no cofre `tracklime/production` do Passron e valem a partir deste deploy. Sem elas, os envios respondem `FILE_STORAGE_UNAVAILABLE` e o resto do app funciona.
- **Assistente:** `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` e `AZURE_OPENAI_MODEL` já estão no cofre de produção.
- O build gera `dist/docs-text.json` (`npm run build:docs-text`), servido nas rotas de llms.txt.

## [1.2.0] - 2026-12-08

### Adicionado

- Homepage pública em `/`, com um globo 3D de serviços e das requisições que correm entre eles, as funcionalidades do Tracklime e o passo a passo para enviar dados via OpenTelemetry. Quem está logado vê o botão "Open dashboard".

### Alterado

- O painel inicial do app saiu de `/` e passou para `/overview`. Login, cadastro e o menu lateral levam para lá. Quem tinha a raiz do site salva como atalho do painel passa a cair na homepage.
- O produto passa a se chamar Tracklime (domínio `tracklime.io`). O nome novo aparece no título da página, no login, no cadastro, na busca do cabeçalho, nos logos, no e-mail de redefinição de senha e nas notificações de alerta (Slack, webhook e e-mail). Sem `RESEND_FROM_EMAIL`, o remetente padrão dos alertas passa a ser `alerts@tracklime.io`.

### Deploy

- Sem migração nem variável de ambiente nova.

## [1.1.2] - 2026-12-08

### Corrigido

- Ao excluir um ambiente, o seletor do cabeçalho passa para o próximo ambiente da lista, ou para o anterior quando o excluído era o último. Antes, o ambiente excluído podia continuar selecionado.
- Uma organização nunca fica sem ambiente: excluir o último cria um "Production" novo, que já fica selecionado.
- A busca do cabeçalho diz "Search Lumina", e o rodapé do e-mail de alerta assina "Lumina Observability Platform". Os dois ainda diziam "Baselime".

### Deploy

- Sem migração nem variável de ambiente nova.

## [1.1.1] - 2026-12-08

### Corrigido

- Excluir um ambiente que já recebeu traces, logs ou métricas não falha mais com erro 500. A telemetria do ambiente é apagada junto com ele.
- Ao criar uma organização pelo cabeçalho, ela já fica selecionada, com o ambiente "Production" dela.
- Os cards de seção da tela de Settings ocupam o card inteiro, sem a faixa vazia embaixo, e o card todo é clicável.
- `RESEND_FROM_EMAIL` aceita o remetente com nome (`Lumina <no-reply@exemplo.com>`), além do e-mail puro. Antes, esse formato impedia o servidor de subir. O e-mail de redefinição de senha usa o nome informado; com o e-mail puro, continua saindo como "Lumina".

### Deploy

- **Migração aplicada no boot** (`drizzle-kit migrate`): `0005` faz `spans`, `logs` e `metrics` serem apagados junto com o ambiente (`ON DELETE CASCADE`) e remove restrições antigas, anteriores às migrações do Drizzle, que também bloqueavam a exclusão. A troca valida as linhas existentes dessas tabelas, então o boot pode demorar mais em bancos com muita telemetria.
- Em produção, a migração `0005` e as variáveis `APP_URL` e `RESEND_FROM_EMAIL` já estão aplicadas.

## [1.1.0] - 2026-12-03

### Adicionado

- **Recuperação de senha.** Na tela de login, "Forgot your password?" envia por e-mail um link para criar uma senha nova. O link vale por 60 minutos e funciona uma única vez. A resposta é a mesma exista ou não uma conta com o e-mail informado, para não revelar quem tem conta.
- Mensagens de erro claras para cada falha conhecida do servidor, nas telas de login, cadastro e redefinição de senha.
- Validação dos formulários de redefinição de senha antes do envio (senha nova de 8 a 72 caracteres).

### Alterado

- Ao concluir a redefinição de senha, todas as sessões abertas antes da troca são encerradas, inclusive em outros dispositivos.
- Telas de login e cadastro refeitas com os componentes do design system.

### Corrigido

- Pedidos de redefinição de senha limitados a 10 por endereço a cada 15 minutos. Acima disso, a tela pede para tentar de novo em alguns minutos.
- Dois pedidos de redefinição feitos ao mesmo tempo geram um único e-mail, e o mesmo link não troca a senha duas vezes.
- A resposta ao pedido de redefinição leva o mesmo tempo exista ou não a conta, inclusive quando o e-mail não pôde ser enviado.
- Salvar a recuperação de senha não apaga mais alterações feitas no perfil do usuário ao mesmo tempo.
- O grid do dashboard salva o layout só quando um widget muda de lugar, em vez de salvar a cada abertura da tela.
- Telas de alertas e widgets do dashboard alinhadas aos dados que o servidor envia, sem quebrar com um widget de tipo inesperado.
- Login de usuário sem avatar.

### Deploy

- **Migrações aplicadas no boot** (`drizzle-kit migrate`): `0003` acrescenta à tabela `users` as colunas da redefinição de senha e um índice único no hash do token; `0004` acrescenta `password_changed_at`. As duas só acrescentam colunas. As migrações mudaram de pasta (`src/infrastructure/database/migrations` → `drizzle/`), mas as já aplicadas continuam reconhecidas.
- **Passo manual:** defina `APP_URL` (endereço público, ex.: `https://lumina.doxacode.com.br`) e `RESEND_FROM_EMAIL` no ambiente de produção. Sem elas o servidor sobe normalmente, mas o e-mail de redefinição de senha não é enviado e a falha aparece no log.
- `DATABASE_URL` agora é lido só do ambiente, sem valor padrão no código.
