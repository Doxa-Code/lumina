/** The words of an instrumentation example in Portuguese: its code stays as written. Tips follow the English ones, one by one. */
export interface InstrumentationExampleText {
  title: string;
  description: string;
  tips?: string[];
}

export const INSTRUMENTATION_SUMMARY_PT =
  'Envie traces, métricas e logs de qualquer serviço com OpenTelemetry. Crie uma chave de API, aponte o exportador para o Tracklime e copie a configuração da sua linguagem.';

/** The name and description of each language, by id. */
export const INSTRUMENTATION_LANGUAGES_PT: Readonly<Record<string, { title?: string; description: string }>> = {
  node: { description: 'Node SDK, Express, spans próprios' },
  python: { description: 'Flask, FastAPI, Django' },
  go: { description: 'net/http, gRPC' },
  java: { description: 'Java agent, Spring Boot' },
  rust: { description: 'crate tracing' },
  browser: { title: 'Navegador / Frontend', description: 'Web SDK, React' },
  dotnet: { description: 'ASP.NET Core, spans próprios' },
  php: { description: 'Laravel' },
  ruby: { description: 'Rails' },
};

/** The words of each example, by id. */
export const INSTRUMENTATION_EXAMPLES_PT: Readonly<Record<string, InstrumentationExampleText>> = {
  'node-basic': {
    title: 'Configuração básica',
    description: 'Configuração completa do SDK do OpenTelemetry com traces, métricas e logs',
    tips: [
      'Instale os pacotes: npm install @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node @opentelemetry/exporter-trace-otlp-http @opentelemetry/exporter-metrics-otlp-http @opentelemetry/exporter-logs-otlp-http',
      'Importe este arquivo antes de qualquer outro código da sua aplicação',
      'As auto-instrumentações capturam sozinhas os traces de HTTP, banco de dados e frameworks',
    ],
  },
  'node-express': {
    title: 'Middleware do Express.js',
    description: 'Middleware próprio para um tracing mais completo no Express.js',
  },
  'node-custom-spans': {
    title: 'Spans e atributos próprios',
    description: 'Criando spans próprios para rastrear a lógica de negócio',
    tips: [
      'Use startActiveSpan para gerenciar o contexto do span automaticamente',
      'Adicione eventos para os marcos importantes do negócio',
      'Sempre registre as exceções e defina o status de erro nas falhas',
    ],
  },
  'python-basic': {
    title: 'Configuração básica',
    description: 'Configuração completa do OpenTelemetry para Python com Flask',
    tips: [
      'Instale: pip install opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp-proto-http',
      'Adicione os instrumentadores do framework: pip install opentelemetry-instrumentation-flask opentelemetry-instrumentation-requests',
    ],
  },
  'python-fastapi': {
    title: 'Integração com FastAPI',
    description: 'Configuração do OpenTelemetry para aplicações FastAPI',
  },
  'python-django': {
    title: 'Integração com Django',
    description: 'Configuração do OpenTelemetry para aplicações Django',
  },
  'go-basic': {
    title: 'Configuração básica',
    description: 'Configuração completa do OpenTelemetry para aplicações Go',
    tips: [
      'Instale: go get go.opentelemetry.io/otel go.opentelemetry.io/otel/sdk go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp',
      'Use a propagação de contexto para o tracing distribuído entre serviços',
    ],
  },
  'go-http': {
    title: 'Servidor e cliente HTTP',
    description: 'Instrumentando servidores e clientes HTTP em Go',
  },
  'go-grpc': {
    title: 'Instrumentação de gRPC',
    description: 'Instrumentação do OpenTelemetry para serviços gRPC',
  },
  'java-agent': {
    title: 'Java Agent (recomendado)',
    description: 'Instrumentação sem código usando o Java Agent do OpenTelemetry',
    tips: [
      'O Java Agent instrumenta sozinho a maioria dos frameworks (Spring, JAX-RS, JDBC etc.)',
      'Nenhuma mudança de código: basta adicionar o agent na inicialização da JVM',
      'Você também pode usar variáveis de ambiente em vez de system properties',
    ],
  },
  'java-spring': {
    title: 'Configuração manual no Spring Boot',
    description: 'Configuração do OpenTelemetry por código no Spring Boot',
  },
  'rust-basic': {
    title: 'Configuração básica com tracing',
    description: 'Configuração do OpenTelemetry usando o ecossistema tracing',
    tips: [
      'A crate tracing se integra direto com o OpenTelemetry',
      'Use #[tracing::instrument] para criar spans automaticamente',
      'As anotações de campo viram atributos do span automaticamente',
    ],
  },
  'browser-basic': {
    title: 'Configuração do SDK do navegador',
    description: 'Configuração do OpenTelemetry para aplicações frontend',
    tips: [
      'Instale: npm install @opentelemetry/sdk-trace-web @opentelemetry/auto-instrumentations-web @opentelemetry/exporter-trace-otlp-http',
      'A auto-instrumentação captura fetch, XHR, o carregamento do documento e as interações do usuário',
      'Lembre de configurar o CORS no seu backend para aceitar os cabeçalhos de trace',
    ],
  },
  'browser-react': {
    title: 'Integração com React',
    description: 'Tracing de componentes React com hooks próprios',
  },
  'dotnet-basic': {
    title: 'Configuração no ASP.NET Core',
    description: 'Configuração do OpenTelemetry para ASP.NET Core',
    tips: [
      'Instale os pacotes NuGet: OpenTelemetry.Extensions.Hosting, OpenTelemetry.Exporter.OpenTelemetryProtocol',
      'Adicione os pacotes de instrumentação: OpenTelemetry.Instrumentation.AspNetCore, OpenTelemetry.Instrumentation.Http',
    ],
  },
  'dotnet-custom': {
    title: 'Spans próprios',
    description: 'Criando spans próprios em .NET',
  },
  'php-basic': {
    title: 'Configuração no Laravel',
    description: 'Configuração do OpenTelemetry para Laravel',
    tips: ['Instale: composer require open-telemetry/sdk open-telemetry/exporter-otlp', 'Registre o service provider em config/app.php'],
  },
  'ruby-rails': {
    title: 'Configuração no Rails',
    description: 'Configuração do OpenTelemetry para aplicações Rails',
    tips: ['Rode: bundle install', 'O método use_all instrumenta sozinho Rails, ActiveRecord, Sidekiq e mais'],
  },
};
