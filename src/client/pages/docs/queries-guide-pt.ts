import type { DocsGuide } from './docs-guide';

/** The guide to queries in Portuguese: the same sections as the English one, in the same order. */
export const QUERIES_GUIDE_PT: DocsGuide = {
  title: 'Queries',
  summary:
    'Todas as formas de fazer uma pergunta ao Tracklime: a busca de logs, as queries por trás de alertas e dashboards, o construtor de queries e a busca global.',
  sections: [
    {
      heading: 'Onde você escreve uma query',
      items: [
        'Busca de logs: a barra de busca de Logs. Uma linha de palavras, frases, expressões regulares e cláusulas `campo<operador>valor`.',
        'Query: um dataset, filtros, um cálculo e um agrupamento. Alertas e widgets de query dos dashboards a executam; o construtor de queries e o "Notify me" começam uma.',
        'Busca global: uma caixa (⌘K / Ctrl+K) que leva um id, um email ou qualquer texto até aquilo que ele nomeia.',
      ],
    },
    {
      heading: 'Busca de logs: palavras, frases e expressões regulares',
      paragraphs: [
        'As cláusulas são separadas por espaços, e um log só aparece quando todas valem (E). Não há OU entre cláusulas: ponha as alternativas numa expressão regular com `|`.',
      ],
      code: {
        language: 'bash',
        code: [
          'timeout                     # a mensagem ou um atributo contém "timeout"',
          '"payment declined"          # a frase inteira, com os espaços',
          '"say \\"hi\\""                # uma barra invertida escapa a aspa dentro da frase',
          '/timeout after \\d+ms/       # uma expressão regular na mensagem',
          '/checkout|payment/          # uma palavra ou a outra',
          '-healthcheck                # um - na frente exclui: sem "healthcheck"',
        ].join('\n'),
      },
      items: [
        'Palavras e frases ignoram maiúsculas e minúsculas. Elas casam com a mensagem ou com o texto dos atributos do log.',
        'Expressões regulares usam a sintaxe do PostgreSQL, ignoram maiúsculas e minúsculas e leem só a mensagem. Um padrão tem até 200 caracteres e precisa ser válido.',
        'Uma expressão regular termina numa barra seguida de um espaço ou do fim da busca. Sem isso, a barra é texto comum: `/checkout` procura o texto "/checkout".',
      ],
    },
    {
      heading: 'Busca de logs: campos',
      paragraphs: [
        'Uma cláusula sobre um campo é o campo, um operador e um valor, sem espaços entre eles: `http.status_code>=500`. Um valor com espaços vai entre aspas: `message:"payment declined"`.',
      ],
      items: [
        '`service`: o serviço que escreveu o log. Igual quer dizer exatamente igual.',
        '`message` (ou `msg` ou `body`): o texto do log. Igual quer dizer que contém o valor, ignorando maiúsculas e minúsculas.',
        '`trace_id` (ou `traceid` ou `trace`) e `span_id` (ou `spanid` ou `span`): a requisição e o span em que o log foi escrito.',
        '`level` (ou `severity`): a severidade, pelo nome ou pelo número. Veja os níveis abaixo.',
        'Qualquer outro nome é um atributo do log ou do seu resource: `http.route`, `user.id`, `k8s.pod.name`. Os nomes dos campos acima não diferenciam maiúsculas; os de atributos são exatos.',
        '`@` na frente sempre lê um atributo, mesmo um com nome de campo: `@service` lê um atributo chamado service.',
        'Um nome com pontos também lê valores aninhados: `order.id` encontra o atributo "order.id" e também `{"order":{"id":7}}`.',
        'Quando a mensagem de um log é um objeto JSON, os seus campos podem ser buscados como atributos.',
      ],
    },
    {
      heading: 'Busca de logs: operadores',
      code: {
        language: 'bash',
        code: [
          'service:checkout            # : e = são iguais: igual a',
          'service!=checkout           # diferente de',
          'http.status_code>=500       # >, >=, <, <= comparam números, em atributos',
          'user.id:*                   # o campo existe',
          'error.type!=*               # o campo não existe',
          '-user.id:*                  # o mesmo: o campo não existe',
          'user.email:/@acme\\.com$/    # o campo casa com uma expressão regular',
          'http.route!=/^\\/health/     # o campo não casa com ela',
        ].join('\n'),
      },
      items: [
        'Valores de atributos casam exatamente. Números e booleanos também casam com o valor tipado: `http.status_code:500` encontra o número 500 e o texto "500"; `cache.hit:true` encontra true.',
        '`>`, `>=`, `<` e `<=` precisam de um número e só funcionam em atributos. Um atributo cujo valor não é número nunca casa com eles.',
        '`*` quer dizer qualquer valor, e só funciona com `=` (ou `:`) e `!=`. Escreva `"*"` entre aspas para procurar um asterisco.',
        'Uma expressão regular num campo só funciona com `=` e `!=`, e ignora maiúsculas e minúsculas.',
        'Uma cláusula de exclusão (um `-` na frente, ou `!=`) também mantém os logs que não têm o campo.',
      ],
    },
    {
      heading: 'Busca de logs: níveis',
      code: {
        language: 'bash',
        code: [
          'level:error                 # só error: severidades 17 a 20',
          'level>=warn                 # warn, error e fatal',
          'level<info                  # trace e debug',
          'level!=debug                # tudo menos debug',
          'severity:17                 # uma severidade só',
        ].join('\n'),
      },
      items: [
        'Os níveis seguem o severityNumber do OpenTelemetry: trace de 1 a 4, debug de 5 a 8, info de 9 a 12, warn (ou warning) de 13 a 16, error de 17 a 20, fatal de 21 a 24.',
        'Um nível compara pela faixa inteira: `level>error` começa em fatal, e `level<=warn` termina em 16.',
        'Um número de 1 a 24 vale só para aquela severidade.',
      ],
    },
    {
      heading: 'Busca de logs: limites e período',
      items: [
        'Uma busca tem até 20 cláusulas e 1000 caracteres.',
        'O período padrão é a última hora, e cobre no máximo 31 dias.',
        'Uma busca inválida não roda. A tela diz o motivo e onde: uma aspa ou expressão regular sem fechar, um padrão inválido, uma comparação sem número, um operador que o campo não aceita ou um nível que não existe.',
        '"Create alert" transforma uma busca em um alerta de logs. As cláusulas que um alerta não consegue filtrar, como expressões regulares, são apontadas.',
      ],
    },
    {
      heading: 'Busca de logs: receitas',
      code: {
        language: 'bash',
        code: [
          'level>=error service:checkout                  # os erros de um serviço',
          'trace_id:4bf92f3577b34da6a3ce929d0e0e4736      # tudo o que uma requisição registrou',
          '@user.id:42 -level:debug                       # um usuário, sem o ruído de debug',
          'http.status_code>=500 http.route:/^\\/api\\//    # erros de servidor na API',
          '"connection refused" -service:healthcheck      # uma frase, deixando um serviço de fora',
          'duration_ms>1000 level>=warn                   # lento e merece atenção',
        ].join('\n'),
      },
    },
    {
      heading: 'Queries: as partes',
      paragraphs: [
        'Uma query lê um dataset num período, mantém os eventos que passam em todos os filtros, separa-os em grupos e transforma cada grupo em um número. Um alerta compara esse número com o seu limite; um widget de dashboard o desenha ao longo do tempo.',
      ],
      items: [
        'Dataset: traces (um evento por span), logs (um por log) ou métricas (um por ponto).',
        'Filtros: até 20, e todos precisam valer.',
        'Cálculo: `COUNT`, ou `AVG`, `SUM`, `MIN`, `MAX`, `P50`, `P95` ou `P99` de um campo numérico.',
        'Agrupar por: até 3 campos. Sem agrupamento, todos os eventos ficam num grupo só.',
        'Período: a janela do alerta (quantos minutos antes de cada verificação ele lê), ou o período do dashboard.',
      ],
    },
    {
      heading: 'Queries: campos',
      items: [
        'Traces: `serviceName`, `name` (o nome do span), `kind` (INTERNAL, SERVER, CLIENT, PRODUCER ou CONSUMER), `statusCode` (OK, ERROR ou UNSET), `durationMs` e `traceId`.',
        'Logs: `serviceName`, `severityText` (o nível como o SDK o enviou, por exemplo ERROR), `severityNumber` (1 a 24), `body` e `traceId`.',
        'Métricas: `serviceName`, `metricName`, `metricType` (GAUGE, COUNTER ou HISTOGRAM) e `value`.',
        'Atributos: `@chave` lê o atributo chave do evento, ou do seu resource quando o evento não o tem: `@http.route`, `@user.id`, `@billedDuration`. A chave é lida como está escrita: `@http.route` é o atributo chamado "http.route".',
        'Campos numéricos, os que um cálculo diferente de COUNT consegue agregar: `durationMs`, `severityNumber`, `value` e qualquer atributo. Eventos cujo atributo não é número ficam fora do cálculo.',
      ],
    },
    {
      heading: 'Queries: operadores de filtro',
      items: [
        '`=` e `!=`: igual ou diferente do valor, comparado como texto e diferenciando maiúsculas. `!=` também mantém os eventos que não têm o campo.',
        '`>`, `>=`, `<` e `<=`: com um número como valor, comparam números, e os eventos cujo campo não é número ficam de fora. Com qualquer outro valor, comparam texto.',
        '`contains`, `starts_with` e `ends_with`: ignoram maiúsculas e minúsculas. `%` e `_` no valor são lidos literalmente.',
        '`not_contains`: ignora maiúsculas e minúsculas, e também mantém os eventos que não têm o campo.',
        'Para erros, filtre por números em vez de nomes: `statusCode = ERROR` em traces, `severityNumber >= 17` em logs, seja qual for a forma como o SDK escreveu o nível.',
      ],
    },
    {
      heading: 'Queries: cálculo e grupos',
      code: {
        language: 'bash',
        code: [
          'COUNT                       # quantos eventos',
          'P95(durationMs)             # percentil 95 da duração do span',
          'AVG(value)                  # média dos pontos de uma métrica',
          'MAX(@billedDuration)        # o maior valor de um atributo',
        ].join('\n'),
      },
      items: [
        'Os percentis são contínuos: P95 é o valor em que ou abaixo do qual estão 95% dos eventos, interpolado entre os dois eventos mais próximos.',
        'Sem eventos, COUNT é 0 e os outros cálculos não têm valor, então não cruzam nenhum limite.',
        'Um grupo é nomeado pelos seus valores unidos por " / ", como `checkout / POST /pay`. Um evento sem um dos campos conta em (none).',
      ],
    },
    {
      heading: 'Queries: exemplos',
      code: {
        language: 'bash',
        code: [
          '# Spans com falha por serviço',
          'dataset: traces',
          'filter:  statusCode = ERROR',
          'calc:    COUNT',
          'group:   serviceName',
          '',
          '# As rotas mais lentas do checkout',
          'dataset: traces',
          'filter:  serviceName = checkout',
          'filter:  @http.route starts_with /api',
          'calc:    P95(durationMs)',
          'group:   @http.route',
          '',
          '# Logs de erro de um cliente',
          'dataset: logs',
          'filter:  severityNumber >= 17',
          'filter:  @customer.id = 42',
          'calc:    COUNT',
          '',
          '# Memória de cada pod',
          'dataset: metrics',
          'filter:  metricName = process.memory.usage',
          'calc:    MAX(value)',
          'group:   @k8s.pod.name',
        ].join('\n'),
      },
    },
    {
      heading: 'Construtor de queries',
      paragraphs: [
        'O construtor de queries (Menu lateral → Queries) monta uma query na tela e mostra o resultado como tabela, ao lado do SQL que ela representa. Com traces como fonte, a aba Traces lista os traces do intervalo. "Notify me" abre um alerta com a mesma query, onde valem todas as regras acima.',
        'O construtor usa um motor mais simples que o de alertas e dashboards. O que ele aplica hoje:',
      ],
      items: [
        'Traces: filtros em `serviceName` (`=`, `!=`, `contains`), `name` (`=`, `contains`) e `statusCode` (`=`); agrupamento por `serviceName`; COUNT, AVG, SUM, MIN e MAX da duração do span.',
        'Logs: filtros em `serviceName` (`=`, `contains`), `severityNumber` (`=`) e `body` (contains); agrupamento por `serviceName` ou `severityText`; o cálculo é sempre uma contagem.',
        'Métricas: filtros no nome da métrica (`=`, `contains`) e no tipo (`=`); agrupamento por nome; COUNT, AVG, SUM, MIN e MAX do valor.',
        'Outros filtros e agrupamentos, atributos e percentis ficam de fora no construtor. Para eles, use "Notify me" e verifique o alerta, ou um widget de query num dashboard.',
        'Período: os últimos 15 minutos, 1 hora, 6 horas, 24 horas, 7 dias ou 30 dias.',
      ],
    },
    {
      heading: 'Busca global',
      items: [
        'Um trace id (32 caracteres hexadecimais) abre o trace.',
        'Um span id (16 caracteres hexadecimais) abre o trace naquele span.',
        'Um email encontra o usuário final.',
        'Qualquer outro texto, de 2 a 200 caracteres, encontra os grupos de erros, serviços, requisições e logs que o mencionam.',
      ],
    },
  ],
  related: ['logs', 'alerts', 'dashboards', 'query-builder', 'global-search'],
};
