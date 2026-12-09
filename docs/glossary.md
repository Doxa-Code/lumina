# Glossário (PT → EN)

Vocabulário do negócio do Tracklime. Cada conceito tem **um** termo em inglês, usado igual no domínio, nas tabelas, nas procedures tRPC, nas rotas, nos erros e nos testes. Termo novo entra aqui no mesmo commit que o introduz no código.

## Identidade (`src/server/modules/identity`)

| Português | English | Significado |
|---|---|---|
| usuário | user | Pessoa com acesso ao Tracklime. Entra com e-mail e senha. |
| e-mail | email | Endereço do usuário, sempre em minúsculas e sem espaços nas pontas. Identifica a conta. |
| senha | password | Segredo do usuário. O Tracklime guarda só o hash (`password hash`). |
| política de senha | password policy | Tamanho aceito para uma senha nova: de 8 a 72 caracteres. |
| redefinição de senha | password reset | Pedido pendente para trocar uma senha esquecida. Cada usuário tem no máximo um; pedir outro substitui o anterior. |
| token de redefinição de senha | password reset token | Segredo de uso único enviado por e-mail, que prova que quem conclui a redefinição recebeu o e-mail. O Tracklime guarda só o hash (`token hash`). |
| solicitar redefinição de senha | request password reset | Gerar o token e enviá-lo por e-mail ao usuário. A resposta é a mesma, exista ou não uma conta com o e-mail informado. |
| concluir redefinição de senha | complete password reset | Trocar a senha usando o token. Consome o token e encerra as sessões abertas antes da troca. |
| desistir da redefinição de senha | withdraw password reset | Descartar a redefinição pendente, por exemplo quando o e-mail não pôde ser enviado. |
| validade da redefinição | password reset validity | Tempo em que o token pode ser usado: 60 minutos a partir do pedido. |
| intervalo entre pedidos | password reset cooldown | Tempo mínimo entre dois pedidos de redefinição do mesmo usuário: 60 segundos. |
| e-mail de redefinição de senha | password reset email | Mensagem que leva o link de redefinição de senha ao usuário. |
| link de redefinição de senha | password reset link | Endereço da tela de conclusão com o token. Para de funcionar quando o token é usado, substituído ou expira. |
| sessão | session | Acesso que começa no login e é identificado pelo token de sessão. Uma sessão iniciada antes da última troca de senha não vale mais. |
| troca de senha | password change | Momento em que a senha foi substituída pela última vez (`password changed at`). Encerra as sessões iniciadas antes dele. |
| conta | account | O que o usuário cuida de si mesmo: perfil e senha. Tela `/account`, aberta pelo menu do avatar. |
| perfil | profile | Nome e e-mail do usuário, que ele mesmo edita (`update profile`). |
| nome | name | Como o usuário aparece no Tracklime: de 1 a 255 caracteres, sem espaços nas pontas. |
| renomear | rename | Trocar o nome do usuário. |
| trocar e-mail | change email | Substituir o e-mail do usuário. Pede a senha atual; o novo e-mail não pode ser de outro usuário e começa não verificado. |
| trocar senha | change password | Substituir a senha informando a atual. Encerra a redefinição pendente e as sessões iniciadas antes; quem trocou recebe um token de sessão novo. |
| senha atual | current password | Senha que o usuário informa para trocar a senha ou o e-mail: prova que é ele, e não alguém com uma sessão aberta. |
| limite de pedidos por endereço | password reset request limit | Máximo de pedidos de redefinição de senha vindos do mesmo endereço: 10 a cada 15 minutos. Acima disso a resposta é `TOO_MANY_PASSWORD_RESET_REQUESTS`. |
| retenção | retention | Quantos dias o projeto guarda a telemetria (`retentionDays`, de 1 a 365): logs, spans e métricas mais antigos são apagados uma vez por dia, de uma vez por projeto e tipo. |
| tipo de telemetria | telemetry kind | Logs, spans ou métricas: o que a retenção do projeto apaga. |

## Erros (`src/server/modules/errors`)

| Português | English | Significado |
|---|---|---|
| ocorrência de erro | error occurrence | Uma vez em que um erro aconteceu: um span que terminou com status `ERROR`. Tipo e mensagem vêm do evento `exception` ou dos atributos `exception.*` do span. |
| ocorrências idênticas | identical occurrences | As ocorrências de erro com o mesmo serviço, tipo e mensagem, contadas juntas pelo banco (quantas, a primeira e a última). O sync dos grupos lê assim, nunca uma a uma. |
| redação do erro | error wording | Serviço, tipo e mensagem de um erro: o que distingue um erro de outro e gera o fingerprint. |
| assinatura do erro | error signature | Serviço, tipo e mensagem sem as partes que mudam a cada ocorrência (UUIDs, timestamps, números). Ocorrências com a mesma assinatura são o mesmo erro. |
| impressão digital | fingerprint | Hash (SHA-256, 32 caracteres) da assinatura. Identifica o erro dentro do projeto. |
| grupo de erros | error group | As ocorrências de um mesmo erro, tratadas como um único problema. Tem status, responsável e eventos. |
| eventos | event count | Quantas ocorrências o grupo tem. São recontadas a cada sincronização, nunca somadas. |
| visto pela primeira vez / pela última vez | first seen / last seen | Momento da ocorrência mais antiga e da mais recente do grupo. |
| status do grupo | error group status | `active` (em aberto), `ignored` (deixado de lado de propósito) ou `resolved` (corrigido). |
| responsável | assignee | Membro da organização do projeto que cuida do grupo. O grupo pode ficar sem responsável. |
| juntar grupos | merge error groups | Levar grupos para dentro de um grupo destino: as impressões digitais deles passam a contar no destino (`merged fingerprints`) e eles deixam de existir. |
| sincronizar grupos | sync error groups | Abrir grupos para erros novos e recontar os existentes a partir das ocorrências, sem mexer em status nem responsável. |
| histograma de erros | error histogram | Ocorrências por hora nas últimas 24 horas, da hora mais antiga para a mais recente. |

## Alertas (`src/server/modules/alerts`)

| Português | English | Significado |
|---|---|---|
| alerta | alert | Query cujo cálculo é comparado a um threshold numa janela, com a frequência definida, avisando os canais quando começa a disparar. |
| query do alerta | alert query | O que o alerta lê: dataset (`traces`, `logs` ou `metrics`), filtros, cálculo e agrupamento. Campo `@chave` lê o atributo `chave` do evento ou do recurso. |
| cálculo | calculation | Como os eventos de um grupo viram um número: `count`, `avg`, `sum`, `min`, `max`, `p50`, `p95` ou `p99` de um campo numérico (count não lê campo). Escrito como `MAX(@billedDuration)`. |
| grupo | group | Combinação de valores dos campos de agrupamento; sem agrupamento, um grupo só. |
| threshold | threshold | Comparação (`>`, `>=`, `<`, `<=`, `=`, `!=`) e número contra os quais o valor de cada grupo é testado. |
| janela | window | Quantos minutos antes do check a query lê: de 1 minuto a 1 dia. |
| frequência | frequency | De quantos em quantos minutos o alerta é checado: de 1 minuto a 1 dia. |
| check | alert check | Uma execução do alerta. Dispara (`triggered`) quando algum grupo passa do threshold; senão passa (`passed`). Sem eventos, count vale 0 e os outros cálculos não têm valor. |
| prévia do check | check preview | Check feito com a definição ainda não salva, para ver o gráfico, os grupos e se dispararia. Não muda o alerta. |
| estado do alerta | alert state | `ok` (o último check passou) ou `firing` (disparou). `pending` e `silenced` vêm dos alertas antigos; um alerta `silenced` só registra os checks. |
| canal de notificação | notification channel | Destino dos avisos do alerta (Slack, e-mail, webhook, PagerDuty, Opsgenie). O alerta avisa quando começa a disparar. |

## Suporte (`src/server/modules/support`)

| Português | English | Significado |
|---|---|---|
| usuário final | end user | Pessoa que usa a aplicação observada (não confundir com o usuário do Tracklime). A telemetria a nomeia pelos atributos `enduser.id`, `user.id`, `enduser.email` ou `user.email`, nessa ordem de preferência. |
| sessão do navegador | browser session | Uma visita à aplicação web observada, do SDK do navegador, identificada pelo atributo `session.id`. Não confundir com a sessão de login do Tracklime (`session`). |
| linha do tempo | timeline | O que um usuário final ou uma sessão do navegador passou num período: requisições (traces) e logs, do mais recente ao mais antigo, com o resumo (primeira e última vez, requisições, falhas, logs de erro, serviços). Mostra até 200 requisições e 200 logs. |
| período da linha do tempo | timeline period | Intervalo lido pela linha do tempo: por padrão os últimos 7 dias, no máximo 31. |
| requisição | request | Um trace inteiro, contado pelo span raiz; falhou quando algum span dele terminou com `ERROR`. |
| filtro por atributo | attribute filter | `chave=valor` que mantém só spans ou logs com esse atributo (ou atributo de recurso). Número e booleano também casam com o valor tipado (`status=500` acha o número 500). |
| busca global | global search | Caixa única (⌘K) que leva um trace id, um span id, um e-mail ou um texto ao que ele nomeia: trace, usuário final, grupo de erros, serviço, requisição ou log. |
| termo de busca | search term | O que se digita na busca global: de 2 a 200 caracteres. Classificado como trace id (32 hex), span id (16 hex), e-mail ou texto. |
| resumo do grupo de erros | error group brief | O grupo de erros com a ocorrência mais recente: o span de erro mais novo dos seus serviços com a mesma mensagem (ou o mesmo começo dela, até o primeiro número), com usuário final, sessão, release e pilha. Base da página do grupo de erros, do help desk e do assistente. |

## Deploys (`src/server/modules/deployments`)

| Português | English | Significado |
|---|---|---|
| deploy | deployment | Uma versão de um serviço posta no ar. Um por serviço e versão no projeto. |
| deploy registrado | reported deployment | Deploy informado pela CI (`POST /v1/deployments`, chave com `ingest`) ou por um membro na tela, com commit, ambiente e descrição opcionais. Registrar uma versão já conhecida a completa. |
| deploy detectado | detected deployment | Deploy que ninguém registrou: a telemetria trouxe um `service.version` nunca visto, e o deploy fica no instante do primeiro span dessa versão. |
| impacto do deploy | deployment impact | Compara a taxa de requisições que falharam na hora antes e na hora depois do deploy: piorou, melhorou, sem mudança ou tráfego insuficiente (menos de 20 requisições de um lado). Conta como mudança 2 pontos e 50% a mais (ou a menos). |
| erros novos do deploy | new error groups of a deployment | Grupos de erros do serviço vistos pela primeira vez na hora depois do deploy. |

## Navegador (`src/server/modules/browser`)

| Português | English | Significado |
|---|---|---|
| SDK do navegador | browser SDK | Script servido em `/sdk/browser.js` (global `Tracklime`) que envia, da aplicação web, erros (span com falha e evento `exception`), requisições (`fetch` e `XMLHttpRequest`), carregamento de página e logs, todos com a sessão do navegador e o usuário final. |
| release | release | A versão da aplicação web (`service.version`): escolhe os source maps e marca o deploy. |
| source map | source map | Mapa (v3) de um arquivo minificado de uma release, enviado pela CI em `POST /v1/sourcemaps` e guardado no storage S3. Casado com a stack pelo caminho do arquivo (sem host, query nem fragmento). Até 20 MB. |
| simbolização | symbolication | Ler uma stack minificada pelos source maps da release: arquivo, linha, coluna e função do código original. |
| rastro | breadcrumbs | As últimas 30 ações do usuário final antes de um erro (navegações, cliques, requisições, mensagens do console), enviadas com ele no atributo `tracklime.breadcrumbs`. |
| gravação da sessão | session recording | O que o usuário final viu numa sessão do navegador (eventos rrweb), opcional (`recordSessions`), com todo input mascarado. Reproduzida na tela da sessão. |
| trecho da gravação | recording chunk | Parte da gravação que o SDK envia a cada poucos segundos (`POST /v1/recordings`), numerada em sequência; os eventos ficam no storage S3 e o índice no banco. Até 5000 eventos e 5 MB. |

## Uptime (`src/server/modules/uptime`)

| Português | English | Significado |
|---|---|---|
| monitor de uptime | uptime monitor | URL http(s) que o Tracklime requisita (GET) a cada intervalo, de 1 a 60 minutos, com timeout de 1 a 30 s. Está no ar quando responde a tempo com um status da faixa esperada (padrão 200 a 399). |
| verificação | uptime check | Uma requisição do monitor: no ar (`up`) ou fora (`down`), com o status, o tempo de resposta e o motivo da falha (timeout, conexão recusada, status inesperado). |
| estado do monitor | uptime state | `pending` até a primeira verificação; `down` depois de 2 falhas seguidas; `up` na primeira verificação que passa. |
| caiu / voltou | went down / recovered | As mudanças de estado que notificam os canais do monitor (os mesmos canais dos alertas). |
| uptime do dia | daily uptime | Fração das verificações do dia (UTC) que passaram; uma barra por dia, cinza sem verificações. |

## Status page (`src/server/modules/status-pages`)

| Português | English | Significado |
|---|---|---|
| status page | status page | Página pública do projeto em `/status/<endereço>`, lida por qualquer pessoa depois de publicada: os monitores marcados para aparecer, com 90 dias de uptime, e os incidentes. Uma por projeto; o endereço (`slug`) é único, de 3 a 60 letras minúsculas, dígitos e hífens. |
| componente | status component | Monitor de uptime mostrado na status page, sem a URL. |
| incidente | status incident | O que a equipe conta aos clientes: título, impacto (`degraded` ou `outage`) e atualizações. Termina com uma atualização `resolved` e não recebe outra depois. |
| atualização do incidente | incident update | Mensagem com o novo status: `investigating`, `identified`, `monitoring` ou `resolved`. |
| status geral | overall status | O topo da página: `outage` com um componente fora ou um incidente aberto de `outage`; `degraded` com um incidente aberto `degraded`; senão `operational`. |

## Runbooks (`src/server/modules/runbooks`)

| Português | English | Significado |
|---|---|---|
| runbook | runbook | Passos em Markdown para tratar um tipo de erro: o que olhar, quem chamar, como resolver. |
| regra do runbook | runbook rule | Texto do erro (contido no tipo ou no título do grupo de erros, sem diferenciar maiúsculas; 3 a 200 caracteres) e/ou serviço. Um runbook sem regra só aparece onde for fixado. |
| fixar runbook | pin a runbook | Ligar à mão um runbook a um grupo de erros. Os fixados aparecem antes dos que casam pela regra. |

## Help desk (`src/server/modules/helpdesk`)

| Português | English | Significado |
|---|---|---|
| integração de help desk | helpdesk integration | O webhook do help desk do projeto (https; http só em localhost), com a chave de assinatura e se está ligado. Uma por projeto. |
| chave de assinatura | signing secret | Segredo gerado pelo Tracklime (`whsec_...`). Cada requisição leva `X-Tracklime-Signature: sha256=<HMAC-SHA256 do corpo>`. Uma chave nova invalida a anterior na hora. |
| enviar ao help desk | send to help desk | POST do grupo de erros (com a ocorrência mais recente, a nota e os links de volta) ao webhook. Qualquer 2xx aceita; `ticketUrl` (ou `url`) na resposta vira o link do ticket. |
| ticket | helpdesk ticket | Ticket do help desk ligado a um grupo de erros: `opened` (enviado pelo Tracklime) ou `linked` (link colado à mão). |
| API de contexto | context API | `GET /v1/end-users/:identifier/context` com uma chave `read`: a timeline do usuário final (7 dias por padrão, até 31), para o help desk mostrar ao lado do ticket. |

## Assistente (`src/server/modules/assistant`)

| Português | English | Significado |
|---|---|---|
| assistente | assistant | Modelo de linguagem (Azure AI, API v1 de chat completions) que explica um grupo de erros ou resume uma timeline. Desligado (e escondido nas telas) sem `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` e `AZURE_OPENAI_MODEL`. |
| explicar grupo de erros | explain error group | O que aconteceu, a causa provável e os próximos passos, a partir dos fatos do grupo, da pilha e dos runbooks. |
| resumir timeline | summarize timeline | O que o usuário final (ou a sessão) fez, o que deu errado e o que dizer a ele, no período da tela. |
| assistente do projeto | project assistant | Tela `/assistant` em que um membro pergunta sobre o projeto atual em linguagem natural. O modelo responde consultando os dados do projeto pelas consultas do app, como o membro que perguntou, sem mudar nada. |
| conversa do projeto | project conversation | As perguntas do membro e as respostas do assistente do projeto, que ficam na tela do membro e vão inteiras a cada pergunta. Lê-se só as 20 mensagens mais recentes, começando numa pergunta; a pergunta tem até 2.000 caracteres. |
| consulta do assistente | assistant tool | Uma operação de leitura do projeto (query do app, como `errors.list` ou `traces.stats`) que o modelo pode chamar para responder. Ficam de fora as do próprio assistente, as que mostram segredos (`helpdesk.integration`, `alerts.listChannels`) e a gravação de sessão (`browser.recording`), grande demais. A resposta mostra quais foram consultadas. |
| telemetria como dado | telemetry as data | A telemetria vai ao modelo entre `<telemetry>`, como dado: texto vindo dos usuários da aplicação nunca é seguido como instrução. |

## Tracing distribuído (`src/server/modules/tracing`)

| Português | English | Significado |
|---|---|---|
| serviço | service | O que emite spans, pelo `service.name` do recurso OpenTelemetry. |
| chamada entre serviços | service call | Um span cujo span pai é de outro serviço: o serviço do pai (caller) chamou o do filho (callee). Um serviço chamando a si mesmo não conta. |
| dependência entre serviços | service dependency | Todas as chamadas de um serviço a outro num período, com o total, as que falharam (span do callee com `ERROR`), a taxa de erro e a duração média. São as arestas do mapa de serviços. |
| mapa de serviços | service map | Os serviços do projeto e as dependências entre eles num período. |
| período do mapa de serviços | service map period | Intervalo lido pelo mapa de serviços: começa antes de terminar e dura no máximo 7 dias. |
| logs do span | span logs | Logs emitidos dentro de um span: mesmo `trace_id` e `span_id`. |
| efeitos downstream | downstream | Os spans abaixo de um span na árvore do trace (filhos, netos...): quantos são, os serviços que tocam, quantos falharam e o mais lento. |
| período do resumo | summary period | O período que os resumos de serviços e endpoints leem: o pedido, ou por padrão as últimas 24 horas. |

## Logs (`src/server/modules/logs`)

| Português | English | Significado |
|---|---|---|
| log | log | Um registro emitido por um serviço: momento, nível, mensagem (`body`), atributos e atributos do recurso, e o trace e o span em que aconteceu, quando houver. |
| log estruturado | structured log | Log cuja mensagem é um objeto JSON (uma linha impressa no stdout ou um corpo em mapa). Os campos do objeto viram atributos pesquisáveis; um atributo enviado com o log vale mais que um campo de mesmo nome. |
| nível | severity level | `trace` (1–4), `debug` (5–8), `info` (9–12), `warn` (13–16), `error` (17–20) ou `fatal` (21–24): faixas do `severityNumber` do OpenTelemetry. |
| busca de logs | log query | O que se digita na barra de busca dos logs: palavras e "frases" que a mensagem contém, `/expressões regulares/`, e `campo<operador>valor` sobre qualquer atributo (`http.status_code>=500`, `user.id:*`, `level>=warn`), com `-` na frente para excluir. Todas as cláusulas valem ao mesmo tempo. No máximo 1000 caracteres e 20 cláusulas. |
| cláusula | clause | Uma condição da busca de logs: texto, expressão regular, comparação de campo, campo existe ou nível. |
| campo | field | O que uma cláusula lê de um log: `service`, `message`, `trace_id`, `span_id`, `level` ou um atributo (do log ou do recurso; `@chave` força o atributo). Chave com ponto também acha o valor aninhado (`order.id` lê `{"order":{"id":7}}`). |
| período da busca | log search period | Intervalo lido pela busca de logs: por padrão a última hora; no máximo 31 dias. |
| histograma de logs | log histogram | Quantos logs da busca caem em cada intervalo do período, separados por nível; o menor intervalo (de 10 segundos a 1 dia) que dê até 60 barras, mais uma quando o período não começa no limite de um intervalo. |
| valores do campo | field values | Os valores mais frequentes de um campo entre os logs da busca, com a contagem: o painel de campos à esquerda. |
| regra de descarte | log drop rule | Regra do projeto aplicada na ingestão, antes de gravar: descarta os logs de um serviço (`service`) ou de um nó (`node`, atributo de recurso `host.name` ou `k8s.node.name`), ou remove um campo (`field`) de todos os logs. No máximo 50 por projeto, sem repetir tipo e valor. |

## Dashboards (`src/server/modules/dashboards`)

| Português | English | Significado |
|---|---|---|
| dashboard | dashboard | Conjunto de widgets de um projeto, com nome e descrição. Tem um dono (`owner`), o membro que o criou. |
| visibilidade do dashboard | dashboard visibility | `private` (só o dono vê e muda) ou `team` (todo membro do projeto vê e muda). Só o dono troca a visibilidade; um dashboard sem dono (anterior a este módulo) é do time, e quem o torna privado vira o dono. |
| widget | widget | Painel de um dashboard, com posição na grade. Tipos: `query` (gráfico de uma query), métrica (`metric_timeseries`, `metric_stat`), lista de traces (`trace_list`), de logs (`log_stream`) ou de alertas (`alert_list`), e texto (`markdown`). |
| widget de query | query widget | Widget que desenha a série da sua query (a mesma forma da query do alerta: dataset, filtros, cálculo e agrupamento) no período do dashboard, em linha, área ou barras (`chart`). Nunca fica sem query. |
| período do dashboard | dashboard range | Quanto tempo antes de agora os widgets leem: 15m, 1h, 6h, 12h, 24h (padrão), 7d ou 30d. Fica no endereço da tela (`?range=`), então o link compartilhado mostra o mesmo período. |
| drill-down | drill-down | Abrir, a partir de um ponto do gráfico de um widget de query, os traces ou logs daquele intervalo, com os filtros da query e os valores do grupo do ponto. |
| alerta a partir do widget | widget alert | Alerta criado com a query de um widget de query, mais o threshold, a janela, a frequência e a severidade escolhidos. |

## MCP (`src/server/modules/mcp`)

| Português | English | Significado |
|---|---|---|
| servidor MCP | MCP server | Endereço `/mcp` que deixa um assistente (Claude, uma IDE) usar o Tracklime pelo Model Context Protocol, agindo como o usuário que o conectou. |
| operação da plataforma | platform operation | Uma procedure tRPC que o servidor MCP oferece como ferramenta (`traces.list` vira `traces_list`). Toda procedure entra, menos as de login, cadastro, senha e as do próprio consentimento. |
| cliente OAuth | OAuth client | Aplicação que se registrou sozinha (registro dinâmico, RFC 7591) para pedir acesso: tem nome, redirect URIs e, se for confidencial, um segredo. |
| cliente público / confidencial | public / confidential client | O público prova quem é só pelo PKCE; o confidencial também pelo segredo (`client_secret_post` ou `client_secret_basic`). |
| redirect URI | redirect URI | Para onde o código volta: https, http só para a própria máquina (localhost) ou o esquema próprio de um app desktop. Comparada exatamente como foi registrada. |
| pedido de autorização | authorization request | O que o cliente manda para `/oauth/authorize`: cliente, redirect URI, desafio PKCE (S256), escopo e state. |
| consentimento | consent | Tela em que o usuário vê o cliente e os escopos e permite ou nega a conexão. |
| escopo | scope | O que a conexão pode fazer: `read` (consultas) e `write` (alterações). `read` vem sempre junto. |
| código de autorização | authorization code | Prova de uso único de que o usuário permitiu, trocada pelos tokens em até 10 minutos. Só o hash é guardado. |
| conexão MCP | MCP connection | Acesso que um usuário deu a um cliente: escopos, token de acesso (1 hora) e token de renovação (30 dias). Aparece em "Connected apps", onde o usuário pode revogá-la. |
| token de acesso / de renovação | access token / refresh token | O de acesso autentica cada pedido ao `/mcp`; o de renovação troca os dois por novos. Só os hashes são guardados. |
| revogar conexão | revoke connection | Apagar a conexão: os tokens dela deixam de valer na hora. |
