import type { FeatureDocText, FeatureGroup } from './feature-docs';

/** The groups of features, in Portuguese. */
export const FEATURE_GROUP_TITLES_PT: Readonly<Record<FeatureGroup, string>> = {
  Observe: 'Observar',
  Investigate: 'Investigar',
  'Alert and report': 'Alertar e comunicar',
  Support: 'Suporte',
  Project: 'Projeto',
};

/**
 * The text of each feature page in Portuguese, by slug. Sections follow the English ones one by one; a section
 * without code takes the code of its English section. The app speaks English, so its labels stay as it shows them.
 */
export const FEATURE_DOCS_PT: Readonly<Record<string, FeatureDocText>> = {
  overview: {
    title: 'Visão geral',
    summary: 'A primeira tela depois de entrar: como estão agora os serviços do projeto atual.',
    whereInApp: 'Menu lateral → Overview',
    sections: [
      {
        heading: 'O que você vê',
        items: [
          'Saúde do sistema, total de requisições, taxa de erro e latência média do projeto.',
          'Os endpoints com a maior latência média e os endpoints que mais falham.',
          'Os erros mais recentes, cada um levando à requisição que o gerou.',
        ],
      },
      {
        heading: 'Antes de chegarem os primeiros dados',
        paragraphs: [
          'Um projeto sem telemetria mostra os três passos para começar: criar uma chave de API, instrumentar a sua aplicação e esperar os dados. Eles aparecem segundos depois da primeira exportação.',
        ],
      },
    ],
  },
  services: {
    title: 'Serviços',
    summary: 'Cada serviço que envia telemetria, com a saúde de cada um.',
    whereInApp: 'Menu lateral → Services',
    sections: [
      {
        heading: 'O que é um serviço',
        paragraphs: [
          'Um serviço é o que emite spans, nomeado pelo atributo service.name do resource do OpenTelemetry. Não há nada para cadastrar: o serviço aparece na primeira vez que envia um span.',
        ],
      },
      {
        heading: 'O que você vê',
        items: [
          'Spans e taxa de erro de cada serviço.',
          'Latência média e p99, para um serviço lento se destacar de um serviço apenas movimentado.',
          'Um resumo da saúde do projeto inteiro.',
        ],
      },
      {
        heading: 'Dicas',
        items: [
          'Defina service.version no resource: o Tracklime passa a detectar cada nova versão como um deploy.',
          'Use um service.name por unidade de deploy, não por instância. As instâncias se distinguem por host.name ou k8s.pod.name.',
        ],
      },
    ],
  },
  'service-map': {
    title: 'Mapa de serviços',
    summary: 'Quais serviços chamam quais, desenhado a partir do tráfego real e não de um diagrama que ficou velho.',
    whereInApp: 'Menu lateral → Service Map',
    sections: [
      {
        heading: 'Como é desenhado',
        paragraphs: [
          'Uma chamada entre serviços é um span cujo span pai pertence a outro serviço: o serviço do pai chamou o serviço do filho. Um serviço chamando a si mesmo não conta.',
          'Cada seta vai de quem chama para quem é chamado e fica mais grossa quanto mais chamadas carrega. O mapa lê um período de até 7 dias.',
        ],
      },
      {
        heading: 'Examinando um serviço',
        items: [
          'Clique em um serviço para listar o que ele chama e quem o chama.',
          'Cada dependência mostra o número de chamadas, a parcela que falhou (o span de quem foi chamado terminou com ERROR) e a duração média.',
        ],
      },
      {
        heading: 'Quando falta uma seta',
        paragraphs: [
          'As setas dependem de o contexto do trace viajar entre os serviços. Confira se os dois lados usam instrumentação do OpenTelemetry que propaga o cabeçalho traceparent, e se o serviço que chama cria um span de cliente para a chamada.',
        ],
      },
    ],
  },
  requests: {
    title: 'Requisições e traces',
    summary: 'Siga uma requisição por todos os serviços que ela toca, span a span, com o tempo que cada passo levou.',
    whereInApp: 'Menu lateral → Requests',
    sections: [
      {
        heading: 'A lista',
        paragraphs: [
          'Cada linha é uma requisição, ou seja, um trace contado pelo seu span raiz, com o horário (UTC), o ponto de entrada, o número de spans, a duração e os problemas. Uma requisição falhou quando algum dos seus spans terminou com ERROR.',
          'Clique em uma linha para abrir o trace logo abaixo dela, sem sair da lista. O trace aberto fica na URL, então o link pode ser compartilhado.',
        ],
      },
      {
        heading: 'O trace',
        items: [
          'Waterfall: cada span numa linha do tempo, para ver o que rodou em paralelo e o que esperou.',
          'Árvore: os spans como um grafo de cima para baixo, um cartão por span com o ícone da sua tecnologia, ligado ao seu pai. Spans com erro ficam em vermelho. Arraste, aproxime e ajuste à tela pelo canto do canvas.',
          'Clique em um span para abrir os detalhes: atributos, eventos, os logs emitidos dentro dele e o que veio abaixo dele.',
        ],
      },
      {
        heading: 'Logs e o que vem abaixo de um span',
        items: [
          'Logs: os logs escritos dentro do span (mesmo trace id e span id), do mais antigo para o mais novo.',
          'Downstream: quantos spans rodaram abaixo dele, os serviços que tocaram, quantos falharam, onde a falha começou e qual foi o mais lento. Um clique abre esse span.',
        ],
      },
    ],
  },
  logs: {
    title: 'Logs',
    summary: 'Busque qualquer log do projeto por texto, expressão regular ou qualquer atributo, e vá direto à requisição que o escreveu.',
    whereInApp: 'Menu lateral → Logs',
    sections: [
      {
        heading: 'A barra de busca',
        paragraphs: [
          'Todas as cláusulas de uma busca valem ao mesmo tempo. Uma busca tem até 20 cláusulas e 1000 caracteres; uma busca inválida mostra onde está o erro.',
        ],
        code: {
          language: 'bash',
          code: [
            'timeout                    # a mensagem contém a palavra',
            '"payment declined"         # a mensagem contém a frase',
            '/timeout \\d+ms/            # expressão regular na mensagem',
            'http.status_code>=500      # compara qualquer campo ou atributo',
            '@user.id:42                # @ força um atributo',
            'order.id:*                 # o campo existe',
            'error.type!=*              # o campo não existe',
            'user.email:/@acme\\.com$/  # um campo contra uma expressão regular',
            'level>=warn                # severidade',
            '-service:healthcheck       # um - na frente exclui',
          ].join('\n'),
        },
      },
      {
        heading: 'Campos',
        items: [
          'Um campo é service, message, trace_id, span_id, level ou qualquer atributo do log ou do seu resource.',
          'Uma chave com pontos também lê valores aninhados: order.id lê {"order":{"id":7}}.',
          'Logs estruturados: quando a mensagem é um objeto JSON, seus campos viram atributos pesquisáveis. Um atributo enviado com o log vale mais que um campo de mesmo nome.',
          'Os níveis seguem o severityNumber do OpenTelemetry: trace, debug, info, warn, error e fatal.',
        ],
      },
      {
        heading: 'Lendo os resultados',
        items: [
          'Período: de 15 minutos a 30 dias, ou um intervalo de datas. O padrão é a última hora; o máximo é 31 dias.',
          'Histograma: os logs da busca ao longo do tempo, separados por nível. Clique em uma barra para aproximar.',
          'Painel de campos: os valores mais comuns de cada campo, com botões para incluir ou excluir um valor.',
          'Modo ao vivo: a lista e o histograma se atualizam a cada 3 segundos.',
          'Um log escrito dentro de um span leva ao seu trace.',
        ],
      },
      {
        heading: 'De uma busca a um alerta',
        paragraphs: [
          '"Create alert" abre um alerta de logs com os filtros da busca, agrupado por serviço. As partes da busca que um alerta não consegue filtrar, como expressões regulares, são apontadas.',
        ],
      },
    ],
  },
  metrics: {
    title: 'Métricas',
    summary: 'As métricas do OpenTelemetry que os seus serviços exportam, como séries temporais.',
    whereInApp: 'Menu lateral → Metrics',
    sections: [
      {
        heading: 'O que você vê',
        items: [
          'Cada métrica recebida, com o seu tipo (gauge, counter, histogram ou summary) e um sparkline.',
          'Um gráfico dos pontos de uma métrica em 15 minutos, 1 hora, 6 horas, 24 horas ou 7 dias, e como os seus valores se distribuem.',
          'Um resumo dos pontos: total de pontos, pontos no intervalo e quando a métrica foi vista pela última vez.',
        ],
      },
      {
        heading: 'Enviando métricas',
        paragraphs: [
          'Exporte métricas OTLP para /v1/metrics com uma chave de API que pode ingerir. Os guias de instrumentação mostram o metric reader de cada linguagem.',
        ],
      },
    ],
  },
  errors: {
    title: 'Erros',
    summary: 'Exceções agrupadas por tipo, com a frequência, quem cuida delas e as requisições que as encontraram.',
    whereInApp: 'Menu lateral → Errors',
    sections: [
      {
        heading: 'Como os erros são agrupados',
        paragraphs: [
          'Uma ocorrência de erro é um span que terminou com status ERROR. O tipo e a mensagem vêm do evento de exceção ou dos atributos exception.* do span.',
          'Ocorrências com o mesmo serviço, tipo e mensagem, tiradas as partes que mudam a cada vez (ids, horários, números), são o mesmo erro: um grupo de erros.',
        ],
      },
      {
        heading: 'A tela',
        items: [
          'O total de erros nas últimas 24 horas, a variação em relação às 24 horas anteriores e um histograma por hora.',
          'Abas Active, Ignored e Resolved, cada uma com a sua contagem.',
          'Filtre por serviço, busque por texto e ordene por última ocorrência, primeira ocorrência ou número de eventos.',
          'Cada erro mostra o histograma de 24 horas e o responsável.',
          'A aba, os filtros, a ordem e a página ficam na URL.',
        ],
      },
      {
        heading: 'Agindo sobre os erros',
        items: [
          'Selecione vários erros para resolver, ignorar, reabrir ou mesclar.',
          'Mesclar: os erros selecionados passam para o que tem mais eventos, e as próximas ocorrências contam nele.',
          'Atribua um erro a um membro da organização.',
          '"Notify me" cria um alerta com a query da tela.',
          'Abra um erro para chegar à página do grupo de erros, com as pessoas afetadas, os runbooks, o help desk e o assistente.',
        ],
      },
    ],
  },
  'query-builder': {
    title: 'Construtor de queries',
    summary: 'Faça as suas próprias perguntas a traces, logs e métricas: filtre, agregue e agrupe, depois leia o resultado.',
    whereInApp: 'Menu lateral → Queries',
    sections: [
      {
        heading: 'Montando uma query',
        items: [
          'Fonte de dados: traces, logs ou métricas.',
          'Filtros em qualquer campo, com um operador.',
          'Agregação: contagem, média, soma, mínimo, máximo ou um percentil de um campo.',
          'Agrupe por um ou mais campos, e escolha o intervalo de tempo e o limite.',
        ],
      },
      {
        heading: 'Lendo o resultado',
        items: [
          'Os resultados como tabela, e o SQL que a query executa.',
          'Com traces como fonte, a aba Traces lista os traces do intervalo da query, que abrem dentro da própria linha. Os filtros de serviço, status e nome valem para ela; os outros são apontados.',
          '"Notify me" transforma a query em um alerta.',
        ],
      },
    ],
  },
  dashboards: {
    title: 'Dashboards',
    summary: 'Os painéis que o seu time olha toda manhã, feitos de queries, métricas, listas e notas.',
    whereInApp: 'Menu lateral → Dashboards',
    sections: [
      {
        heading: 'Widgets',
        items: [
          'Query: um gráfico de linha, área ou barras de uma query (dataset, filtros, cálculo e agrupamento), a mesma query que um alerta executa.',
          'Métrica: uma série temporal ou um número único de uma métrica.',
          'Listas: traces recentes, um fluxo de logs ou os alertas do projeto.',
          'Texto: notas em Markdown.',
          'Arraste os widgets para organizar a grade; o layout é salvo quando um widget se move.',
        ],
      },
      {
        heading: 'Período e detalhamento',
        items: [
          'Todo widget lê o período do dashboard: 15 minutos, 1, 6, 12 ou 24 horas (o padrão), 7 ou 30 dias. O período fica na URL, então um link compartilhado mostra o mesmo período.',
          'Clique em um ponto de um widget de query para abrir os traces ou logs daquele intervalo, com os filtros da query e os valores do grupo do ponto.',
          '"Create alert" no menu de um widget de query cria um alerta com a query dele.',
        ],
      },
      {
        heading: 'Compartilhando',
        items: [
          'Um dashboard é privado (só o dono vê) ou compartilhado com o time (todo membro do projeto vê e edita).',
          'Só o dono muda a visibilidade. Um dashboard do time oferece um botão para copiar o link.',
          'Duplique um dashboard em uma cópia privada sua.',
        ],
      },
    ],
  },
  'global-search': {
    title: 'Busca global',
    summary: 'Uma caixa que leva um trace id, um span id, um email ou qualquer texto até aquilo que ele nomeia.',
    whereInApp: 'Cabeçalho → caixa de busca, ou ⌘K / Ctrl+K em qualquer lugar do app',
    sections: [
      {
        heading: 'O que ela reconhece',
        items: [
          'Um trace id (32 caracteres hexadecimais) abre o trace.',
          'Um span id (16 caracteres hexadecimais) abre o trace naquele span.',
          'Um email encontra o usuário final.',
          'Qualquer outro texto (de 2 a 200 caracteres) encontra grupos de erros, serviços, requisições e logs que o mencionam.',
        ],
      },
      {
        heading: 'Dica',
        paragraphs: [
          'Cole o id ou o email de um ticket de suporte direto na busca: é o caminho mais rápido de uma reclamação até o que aconteceu.',
        ],
      },
    ],
  },
  alerts: {
    title: 'Alertas',
    summary: 'Seja avisado quando um número passa do limite: qualquer query sobre traces, logs ou métricas, verificada a cada poucos minutos.',
    whereInApp: 'Settings → Alerts & Notifications, e "Notify me" ou "Create alert" em Errors, Logs, Queries e Dashboards',
    sections: [
      {
        heading: 'O que é um alerta',
        items: [
          'Uma query: o dataset (traces, logs ou métricas), filtros, agrupamento e um cálculo. Um campo escrito @chave lê o atributo chave do evento ou do seu resource.',
          'Um cálculo transforma os eventos de um grupo em um número: count, avg, sum, min, max, p50, p95 ou p99 de um campo numérico, escrito como MAX(@billedDuration).',
          'Um limite: uma comparação (>, >=, <, <=, =, !=) e um número, testados contra o valor de cada grupo.',
          'Uma janela (quantos minutos antes da verificação a query lê) e uma frequência (de quanto em quanto tempo é verificado), cada uma de 1 minuto a 1 dia.',
        ],
      },
      {
        heading: 'Verificando antes de salvar',
        paragraphs: [
          '"Check alert" executa a definição antes de salvar e mostra se ela dispararia, com um gráfico de cada grupo e a faixa do limite.',
        ],
      },
      {
        heading: 'Quando dispara',
        items: [
          'Cada verificação passa ou dispara: dispara quando algum grupo cruza o limite. Sem eventos, count é 0 e os outros cálculos não têm valor.',
          'O alerta avisa os seus canais de notificação quando começa a disparar.',
          'A página do alerta mostra as últimas verificações, o histórico e se o alerta está ligado.',
        ],
      },
      {
        heading: 'Canais de notificação',
        paragraphs: [
          'Os canais são para onde alertas e monitores de uptime mandam os seus avisos: Slack, email, webhook, PagerDuty ou Opsgenie. Configure-os uma vez em Notification Channels e escolha-os em cada alerta.',
        ],
      },
    ],
  },
  uptime: {
    title: 'Uptime',
    summary: 'O Tracklime acessa as suas URLs a cada poucos minutos e avisa quando uma cai e quando ela volta.',
    whereInApp: 'Menu lateral → Uptime',
    sections: [
      {
        heading: 'Um monitor',
        items: [
          'Uma URL http(s) acessada com GET a cada 1 a 60 minutos, com timeout de 1 a 30 segundos.',
          'Ela está no ar quando responde a tempo com um status na faixa esperada (200 a 399 por padrão).',
          'Cada verificação registra se passou, o status, o tempo de resposta e, quando falhou, o motivo: timeout, conexão recusada ou status inesperado.',
        ],
      },
      {
        heading: 'Caiu e voltou',
        items: [
          'Um monitor fica pendente até a primeira verificação, fora do ar depois de 2 verificações seguidas com falha, e no ar de novo na primeira verificação que passa.',
          'Cair e voltar avisam os canais do monitor, os mesmos canais que os alertas usam.',
          'Uma barra por dia (UTC) mostra a parcela de verificações que passaram nos últimos 30 dias; cinza quer dizer sem verificações.',
        ],
      },
      {
        heading: 'Na página de status',
        paragraphs: ['Marque um monitor para ser exibido e ele vira um componente da página de status pública, sem a sua URL.'],
      },
    ],
  },
  'status-page': {
    title: 'Página de status',
    summary: 'Uma página pública para os seus clientes: a saúde do que você opera e os incidentes que você comunica.',
    whereInApp: 'Menu lateral → Status page',
    sections: [
      {
        heading: 'A página',
        items: [
          'Depois de publicada, qualquer pessoa a lê em /status/<endereço>, sem entrar. Cada projeto tem uma.',
          'O endereço é único: de 3 a 60 letras minúsculas, dígitos e hifens.',
          'Ela mostra os monitores de uptime marcados para exibição, com 90 dias de uptime, e os incidentes.',
          'O status geral no topo é outage quando um componente está fora do ar ou há um incidente de outage aberto, degraded quando há um incidente de degradação aberto, e operational nos outros casos.',
        ],
      },
      {
        heading: 'Incidentes',
        items: [
          'Um incidente tem um título, um impacto (degraded ou outage) e atualizações.',
          'Cada atualização leva uma mensagem e o novo status: investigating, identified, monitoring ou resolved.',
          'Um incidente termina com uma atualização resolved e não aceita atualizações depois dela.',
        ],
      },
    ],
  },
  deployments: {
    title: 'Deploys',
    summary: 'Cada versão que você publica, e se as falhas começaram depois dela.',
    whereInApp: 'Menu lateral → Deployments',
    sections: [
      {
        heading: 'De onde vêm os deploys',
        items: [
          'Detectados: chega telemetria com um service.version nunca visto antes. O deploy é posicionado no primeiro span dessa versão.',
          'Informados: o CI (ou um membro, pela tela) informa a versão, com commit, ambiente e descrição opcionais. Informar uma versão já detectada a completa.',
        ],
      },
      {
        heading: 'Impacto de um deploy',
        items: [
          'Compara a parcela de requisições com falha na hora anterior e na hora posterior ao deploy: pior, melhor, sem mudança ou tráfego insuficiente (menos de 20 requisições em um dos lados).',
          'Uma mudança conta quando varia pelo menos 2 pontos e 50%.',
          'Lista os grupos de erros do serviço vistos pela primeira vez na hora seguinte a ele.',
        ],
      },
      {
        heading: 'Source maps',
        paragraphs: [
          'Os source maps enviados para cada release de uma aplicação web aparecem na mesma tela. Veja o guia do Browser SDK para enviá-los pelo CI.',
        ],
      },
    ],
  },
  'end-users': {
    title: 'Usuários finais e sessões do navegador',
    navTitle: 'Usuários finais',
    summary: 'De um ticket de suporte ao que aquela pessoa passou: as requisições, os erros, os logs e, se quiser, uma gravação.',
    whereInApp: 'Menu lateral → End users',
    sections: [
      {
        heading: 'Quem é um usuário final',
        paragraphs: [
          'Um usuário final é uma pessoa usando a aplicação que você observa, não um usuário do Tracklime. A telemetria o identifica pelo atributo enduser.id, user.id, enduser.email ou user.email, nessa ordem. O Browser SDK os define com Tracklime.setUser.',
        ],
      },
      {
        heading: 'A linha do tempo',
        items: [
          'Encontre um usuário final por id ou email, ou escolha um visto recentemente.',
          'A linha do tempo dele mostra requisições e logs, do mais novo para o mais antigo, com um resumo: primeira e última vez visto, requisições, falhas, logs de erro e serviços tocados.',
          'O período é de 7 dias por padrão, até 31. Mostra até 200 requisições e 200 logs.',
          'Filtre por atributo com chave=valor; números e booleanos casam com valores tipados (status=500 encontra o número 500).',
        ],
      },
      {
        heading: 'Sessões do navegador',
        items: [
          'Uma sessão do navegador é uma visita à sua aplicação web, identificada por session.id, enviada pelo Browser SDK.',
          'A página dela mostra a mesma linha do tempo daquela visita, mais o replay quando a sessão foi gravada.',
          'As gravações são opcionais (recordSessions) e mascaram todo campo de entrada; marque mais com as classes tracklime-mask e tracklime-block.',
          'Os erros enviados pelo navegador levam as 30 últimas ações antes deles (navegações, cliques, requisições, mensagens do console).',
        ],
      },
    ],
  },
  'error-groups': {
    title: 'Página do grupo de erros',
    navTitle: 'Grupo de erros',
    summary: 'Tudo o que o time de suporte precisa para agir sobre um erro: quem ele afetou, a stack, os runbooks, o help desk e o assistente.',
    whereInApp: 'Errors → abra um erro',
    sections: [
      {
        heading: 'O que ela mostra',
        items: [
          'A ocorrência mais recente: o usuário final, a sessão do navegador, a release e o stack trace. As stacks do navegador são lidas pelos source maps da release.',
          'Os runbooks que combinam com o erro, os fixados primeiro.',
          'Os tickets do help desk sobre ele, e o botão para enviá-lo ao seu help desk.',
          'O assistente, quando ligado, para explicar o erro.',
        ],
      },
    ],
  },
  runbooks: {
    title: 'Runbooks',
    summary: 'Como o seu time lida com cada tipo de erro, mostrado bem ao lado dos erros a que se aplica.',
    whereInApp: 'Menu lateral → Runbooks',
    sections: [
      {
        heading: 'Um runbook',
        items: [
          'Passos em Markdown: o que verificar, quem chamar, como corrigir.',
          'Uma regra: um texto de erro (procurado no tipo ou no título do grupo de erros, sem diferenciar maiúsculas; de 3 a 200 caracteres) e/ou um serviço. Todo grupo de erros que a regra encontra mostra o runbook.',
          'Um runbook sem regra só aparece onde estiver fixado.',
        ],
      },
      {
        heading: 'Fixando',
        paragraphs: ['Fixe um runbook em um grupo de erros manualmente, pela página do grupo. Os runbooks fixados aparecem antes dos encontrados por regra.'],
      },
    ],
  },
  'help-desk': {
    title: 'Help desk',
    summary: 'Abra tickets em qualquer help desk que aceite webhooks, e mostre a linha do tempo do usuário final ao lado deles.',
    whereInApp: 'Settings → Help desk',
    sections: [
      {
        heading: 'Enviando um grupo de erros',
        items: [
          'Configure o webhook do seu help desk (Zendesk, Freshdesk, Intercom, o seu próprio). Ele precisa ser https; http só em localhost.',
          '"Send to help desk" envia o grupo de erros como JSON: a ocorrência mais recente, a sua nota e links de volta ao Tracklime.',
          'Qualquer resposta 2xx é aceita. Um ticketUrl (ou url) na resposta vira o link do ticket.',
          'Um ticket aberto em outro lugar também pode ser vinculado manualmente.',
        ],
      },
      {
        heading: 'Conferindo a assinatura',
        paragraphs: [
          'Cada requisição leva X-Tracklime-Signature: sha256=<HMAC-SHA256 do corpo>, assinada com o segredo da integração (whsec_...). Trocar o segredo faz o antigo parar de funcionar na hora.',
        ],
      },
      {
        heading: 'API de contexto',
        paragraphs: [
          'O seu help desk pode ler a linha do tempo de um usuário final para mostrá-la ao lado do ticket, com uma chave de API que pode ler. O período padrão é de 7 dias, até 31.',
        ],
      },
    ],
  },
  assistant: {
    title: 'Assistente',
    summary: 'Um modelo de linguagem que explica um grupo de erros ou resume o que um usuário final passou.',
    whereInApp: 'Página do grupo de erros e linhas do tempo de usuário final e de sessão do navegador',
    sections: [
      {
        heading: 'O que ele faz',
        items: [
          'Explica um grupo de erros: o que aconteceu, a causa provável e os próximos passos, a partir dos fatos do grupo, da sua stack e dos seus runbooks.',
          'Resume uma linha do tempo: o que o usuário final (ou a sessão) fez, o que deu errado e o que dizer a ele, no período da tela.',
        ],
      },
      {
        heading: 'Segurança',
        paragraphs: [
          'A telemetria chega ao modelo como dado. Um texto vindo dos usuários da sua aplicação nunca é seguido como instrução.',
        ],
      },
      {
        heading: 'Disponibilidade',
        paragraphs: ['O assistente só aparece quando o servidor tem um modelo de linguagem configurado. Sem ele, os botões ficam ocultos.'],
      },
    ],
  },
  'api-keys': {
    title: 'Chaves de API',
    summary: 'As chaves que as suas aplicações e ferramentas usam para enviar telemetria a um projeto, ou para ler dele.',
    whereInApp: 'Menu lateral → API Keys',
    sections: [
      {
        heading: 'Permissões',
        items: [
          'Enviar telemetria (ingest): para exportadores OTLP, o Browser SDK, source maps e deploys. Chaves de ingest podem ficar num navegador, por isso nunca leem.',
          'Ler dados (read): para servidores, como um help desk lendo o contexto de um usuário final.',
        ],
      },
      {
        heading: 'Usando uma chave',
        paragraphs: ['Envie a chave no cabeçalho x-api-key, ou como Authorization: Bearer <chave>. A chave aparece uma vez só, quando é criada: copie-a nesse momento.'],
        code: {
          language: 'bash',
          code: [
            'OTEL_EXPORTER_OTLP_ENDPOINT={{origin}}',
            'OTEL_EXPORTER_OTLP_PROTOCOL=http/json',
            'OTEL_EXPORTER_OTLP_HEADERS=x-api-key=<sua chave de API>',
          ].join('\n'),
        },
      },
    ],
  },
  'data-retention': {
    title: 'Retenção de dados e regras de descarte',
    navTitle: 'Retenção de dados',
    summary: 'Por quanto tempo um projeto guarda os seus logs, traces e métricas, e o que ele descarta antes de guardar.',
    whereInApp: 'Settings → Data retention',
    sections: [
      {
        heading: 'Retenção',
        items: [
          'Escolha por quantos dias o projeto guarda os seus logs, traces e métricas, de 1 a 365.',
          'Os dados mais antigos que isso são apagados todo dia às 03:30 UTC.',
          'A tela mostra quanto o projeto armazena.',
        ],
      },
      {
        heading: 'Regras de descarte',
        paragraphs: ['As regras de descarte rodam na ingestão, antes de qualquer coisa ser armazenada, então os dados descartados nunca contam. Até 50 por projeto.'],
        items: [
          'Descartar os logs de um serviço.',
          'Descartar os logs de um nó (o atributo de resource host.name ou k8s.node.name).',
          'Remover um campo de todos os logs.',
        ],
      },
    ],
  },
  team: {
    title: 'Organizações, projetos e time',
    navTitle: 'Time e projetos',
    summary: 'Como o Tracklime separa os seus dados, e quem pode vê-los.',
    whereInApp: 'Cabeçalho → seletores de organização e de projeto; Settings → Team',
    sections: [
      {
        heading: 'Organizações e projetos',
        items: [
          'Uma organização reúne o seu time e os seus projetos. Troque de organização pelo cabeçalho.',
          'Um projeto guarda telemetria: traces, logs, métricas e tudo o que é feito com eles. As chaves de API pertencem a um projeto, então a chave decide para onde os dados vão.',
          'Uma organização sempre tem ao menos um projeto: apagar o último cria um novo "Production".',
          'Apagar um projeto apaga também a telemetria dele.',
        ],
      },
      {
        heading: 'Time',
        paragraphs: ['Adicione membros à organização em Settings → Team. Os membros podem ser responsáveis por grupos de erros e compartilham dashboards com o time.'],
        items: [
          'Owner: controle total da organização e de todos os projetos.',
          'Admin: gerencia os membros e todas as configurações do projeto.',
          'Member: vê e edita os dados do projeto.',
          'Viewer: acesso somente leitura aos dados do projeto.',
        ],
      },
    ],
  },
};
