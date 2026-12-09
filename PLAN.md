# Plano: Sistema de Observabilidade Completo (Clone Baselime)

## Visão Geral

Sistema de observabilidade completo usando OpenTelemetry como padrão de coleta, com suporte a traces distribuídos, logs estruturados e métricas. Arquitetura baseada em Clean Architecture, DDD e Clean Code.

## Stack Tecnológica

| Componente | Tecnologia |
|------------|------------|
| Runtime | Node.js + TypeScript |
| Frontend | React + Vite |
| Backend | tRPC (server actions pattern) |
| Banco de Dados | PostgreSQL com particionamento |
| ORM | Drizzle ORM |
| Ingestão | OTLP (OpenTelemetry Protocol) via gRPC/HTTP |
| Autenticação | Auth completo (users/orgs/RBAC) |
| Deploy | Docker / Docker Compose |

## Arquitetura de Alto Nível

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Aplicações Instrumentadas                      │
│              (SDKs OpenTelemetry: Node, Python, Go, etc)             │
└─────────────────────────────────┬───────────────────────────────────┘
                                  │ OTLP (gRPC :4317 / HTTP :4318)
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         INGEST LAYER                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                  │
│  │ Traces      │  │ Logs        │  │ Metrics     │                  │
│  │ Receiver    │  │ Receiver    │  │ Receiver    │                  │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘                  │
│         │                │                │                          │
│         └────────────────┼────────────────┘                          │
│                          ▼                                           │
│              ┌───────────────────────┐                               │
│              │  Processing Pipeline  │                               │
│              │  (batch, transform)   │                               │
│              └───────────┬───────────┘                               │
└──────────────────────────┼──────────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       STORAGE LAYER                                  │
│                                                                      │
│  PostgreSQL (Particionado por tempo)                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │
│  │ spans        │  │ logs         │  │ metrics      │               │
│  │ (traces)     │  │              │  │              │               │
│  └──────────────┘  └──────────────┘  └──────────────┘               │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │
│  │ users        │  │ organizations│  │ projects     │               │
│  └──────────────┘  └──────────────┘  └──────────────┘               │
└─────────────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        API LAYER (tRPC)                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                  │
│  │ Traces      │  │ Logs        │  │ Metrics     │                  │
│  │ Router      │  │ Router      │  │ Router      │                  │
│  └─────────────┘  └─────────────┘  └─────────────┘                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                  │
│  │ Query       │  │ Auth        │  │ Projects    │                  │
│  │ Router      │  │ Router      │  │ Router      │                  │
│  └─────────────┘  └─────────────┘  └─────────────┘                  │
└─────────────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      FRONTEND (React + Vite)                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                  │
│  │ Trace View  │  │ Logs View   │  │ Metrics     │                  │
│  │ (Waterfall) │  │             │  │ Dashboard   │                  │
│  └─────────────┘  └─────────────┘  └─────────────┘                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                  │
│  │ Query       │  │ Errors      │  │ Services    │                  │
│  │ Builder     │  │ View        │  │ Overview    │                  │
│  └─────────────┘  └─────────────┘  └─────────────┘                  │
└─────────────────────────────────────────────────────────────────────┘
```

## Estrutura de Diretórios (Clean Architecture + DDD)

```
/
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
├── drizzle.config.ts
├── vite.config.ts
│
├── src/
│   │
│   ├── domain/                          # DOMAIN LAYER (Entities, Value Objects, Domain Services)
│   │   ├── telemetry/
│   │   │   ├── entities/
│   │   │   │   ├── Span.ts              # Entidade de Span (trace)
│   │   │   │   ├── Log.ts               # Entidade de Log
│   │   │   │   ├── Metric.ts            # Entidade de Métrica
│   │   │   │   └── Trace.ts             # Agregado de Trace (conjunto de spans)
│   │   │   ├── value-objects/
│   │   │   │   ├── TraceId.ts
│   │   │   │   ├── SpanId.ts
│   │   │   │   ├── SpanKind.ts
│   │   │   │   ├── SpanStatus.ts
│   │   │   │   ├── Severity.ts
│   │   │   │   └── Attributes.ts
│   │   │   ├── services/
│   │   │   │   ├── TraceAggregator.ts   # Agrega spans em trace tree
│   │   │   │   └── ErrorDetector.ts     # Detecta erros em spans/logs
│   │   │   └── repositories/
│   │   │       ├── ISpanRepository.ts
│   │   │       ├── ILogRepository.ts
│   │   │       └── IMetricRepository.ts
│   │   │
│   │   ├── identity/
│   │   │   ├── entities/
│   │   │   │   ├── User.ts
│   │   │   │   ├── Organization.ts
│   │   │   │   ├── Project.ts
│   │   │   │   └── ApiKey.ts
│   │   │   ├── value-objects/
│   │   │   │   ├── Email.ts
│   │   │   │   ├── Password.ts
│   │   │   │   └── Role.ts
│   │   │   └── repositories/
│   │   │       ├── IUserRepository.ts
│   │   │       ├── IOrganizationRepository.ts
│   │   │       └── IProjectRepository.ts
│   │   │
│   │   ├── query/
│   │   │   ├── entities/
│   │   │   │   ├── SavedQuery.ts
│   │   │   │   ├── Dashboard.ts
│   │   │   │   └── Alert.ts
│   │   │   ├── value-objects/
│   │   │   │   ├── QueryFilter.ts
│   │   │   │   ├── Aggregation.ts
│   │   │   │   └── TimeRange.ts
│   │   │   └── services/
│   │   │       └── QueryBuilder.ts      # Constrói queries dinâmicas
│   │   │
│   │   └── shared/
│   │       ├── Entity.ts                # Base class para entidades
│   │       ├── ValueObject.ts           # Base class para value objects
│   │       ├── AggregateRoot.ts         # Base class para aggregates
│   │       └── DomainEvent.ts           # Base class para domain events
│   │
│   ├── application/                     # APPLICATION LAYER (Use Cases)
│   │   ├── telemetry/
│   │   │   ├── commands/
│   │   │   │   ├── IngestSpans.ts       # Processa spans recebidos via OTLP
│   │   │   │   ├── IngestLogs.ts        # Processa logs recebidos via OTLP
│   │   │   │   └── IngestMetrics.ts     # Processa métricas recebidas via OTLP
│   │   │   └── queries/
│   │   │       ├── GetTrace.ts          # Busca trace completo por ID
│   │   │       ├── SearchSpans.ts       # Busca spans com filtros
│   │   │       ├── SearchLogs.ts        # Busca logs com filtros
│   │   │       ├── GetMetrics.ts        # Busca métricas agregadas
│   │   │       └── GetServiceMap.ts     # Gera mapa de serviços
│   │   │
│   │   ├── identity/
│   │   │   ├── commands/
│   │   │   │   ├── CreateUser.ts
│   │   │   │   ├── CreateOrganization.ts
│   │   │   │   ├── CreateProject.ts
│   │   │   │   ├── GenerateApiKey.ts
│   │   │   │   └── InviteMember.ts
│   │   │   └── queries/
│   │   │       ├── GetUser.ts
│   │   │       ├── GetOrganization.ts
│   │   │       └── GetProjects.ts
│   │   │
│   │   ├── query/
│   │   │   ├── commands/
│   │   │   │   ├── SaveQuery.ts
│   │   │   │   ├── CreateDashboard.ts
│   │   │   │   └── CreateAlert.ts
│   │   │   └── queries/
│   │   │       ├── ExecuteQuery.ts      # Executa query dinâmica
│   │   │       └── GetDashboard.ts
│   │   │
│   │   └── shared/
│   │       ├── Command.ts               # Interface base para commands
│   │       ├── Query.ts                 # Interface base para queries
│   │       └── UseCaseResult.ts         # Result pattern
│   │
│   ├── infrastructure/                  # INFRASTRUCTURE LAYER
│   │   ├── database/
│   │   │   ├── schema/
│   │   │   │   ├── telemetry.ts         # Schema: spans, logs, metrics
│   │   │   │   ├── identity.ts          # Schema: users, orgs, projects
│   │   │   │   └── query.ts             # Schema: saved_queries, dashboards
│   │   │   ├── migrations/
│   │   │   ├── repositories/
│   │   │   │   ├── DrizzleSpanRepository.ts
│   │   │   │   ├── DrizzleLogRepository.ts
│   │   │   │   ├── DrizzleMetricRepository.ts
│   │   │   │   ├── DrizzleUserRepository.ts
│   │   │   │   └── ...
│   │   │   └── connection.ts            # Pool de conexões
│   │   │
│   │   ├── otlp/                        # OpenTelemetry Protocol Receivers
│   │   │   ├── grpc/
│   │   │   │   ├── TraceService.ts      # gRPC service para traces
│   │   │   │   ├── LogsService.ts       # gRPC service para logs
│   │   │   │   └── MetricsService.ts    # gRPC service para métricas
│   │   │   ├── http/
│   │   │   │   ├── traces.ts            # HTTP endpoint para traces
│   │   │   │   ├── logs.ts              # HTTP endpoint para logs
│   │   │   │   └── metrics.ts           # HTTP endpoint para métricas
│   │   │   ├── proto/                   # Protobuf definitions (OTLP)
│   │   │   │   ├── trace.proto
│   │   │   │   ├── logs.proto
│   │   │   │   └── metrics.proto
│   │   │   └── processors/
│   │   │       ├── BatchProcessor.ts    # Agrupa dados para insert eficiente
│   │   │       └── AttributeNormalizer.ts
│   │   │
│   │   ├── auth/
│   │   │   ├── JwtService.ts
│   │   │   ├── PasswordHasher.ts
│   │   │   ├── ApiKeyValidator.ts
│   │   │   └── SessionManager.ts
│   │   │
│   │   └── cache/
│   │       └── RedisCache.ts            # Opcional: cache para queries frequentes
│   │
│   ├── interface/                       # INTERFACE LAYER (Controllers, Presenters)
│   │   ├── trpc/
│   │   │   ├── context.ts               # Contexto tRPC (user, project)
│   │   │   ├── router.ts                # Root router
│   │   │   ├── routers/
│   │   │   │   ├── auth.router.ts
│   │   │   │   ├── traces.router.ts
│   │   │   │   ├── logs.router.ts
│   │   │   │   ├── metrics.router.ts
│   │   │   │   ├── query.router.ts
│   │   │   │   ├── projects.router.ts
│   │   │   │   └── errors.router.ts
│   │   │   └── middleware/
│   │   │       ├── auth.middleware.ts
│   │   │       └── rateLimit.middleware.ts
│   │   │
│   │   └── http/
│   │       └── health.ts                # Health check endpoint
│   │
│   ├── web/                             # FRONTEND (React + Vite)
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── ui/                      # Componentes base (shadcn/ui)
│   │   │   ├── layout/
│   │   │   │   ├── Sidebar.tsx
│   │   │   │   ├── Header.tsx
│   │   │   │   └── Layout.tsx
│   │   │   ├── traces/
│   │   │   │   ├── TraceList.tsx
│   │   │   │   ├── TraceDetail.tsx
│   │   │   │   ├── TraceWaterfall.tsx   # Visualização waterfall
│   │   │   │   ├── SpanCard.tsx
│   │   │   │   └── ServiceGraph.tsx     # Grafo de dependências
│   │   │   ├── logs/
│   │   │   │   ├── LogList.tsx
│   │   │   │   ├── LogDetail.tsx
│   │   │   │   └── LogChart.tsx
│   │   │   ├── metrics/
│   │   │   │   ├── MetricChart.tsx
│   │   │   │   └── Dashboard.tsx
│   │   │   ├── query/
│   │   │   │   ├── QueryBuilder.tsx
│   │   │   │   ├── FilterBuilder.tsx
│   │   │   │   ├── AggregationPicker.tsx
│   │   │   │   └── ResultsTable.tsx
│   │   │   ├── errors/
│   │   │   │   ├── ErrorList.tsx
│   │   │   │   └── ErrorDetail.tsx
│   │   │   └── services/
│   │   │       ├── ServiceList.tsx
│   │   │       └── ServiceDetail.tsx
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   ├── Login.tsx
│   │   │   │   ├── Register.tsx
│   │   │   │   └── Invite.tsx
│   │   │   ├── dashboard/
│   │   │   │   └── Home.tsx
│   │   │   ├── traces/
│   │   │   │   ├── TracesPage.tsx
│   │   │   │   └── TraceDetailPage.tsx
│   │   │   ├── logs/
│   │   │   │   └── LogsPage.tsx
│   │   │   ├── metrics/
│   │   │   │   └── MetricsPage.tsx
│   │   │   ├── queries/
│   │   │   │   ├── QueriesPage.tsx
│   │   │   │   └── QueryEditorPage.tsx
│   │   │   ├── errors/
│   │   │   │   └── ErrorsPage.tsx
│   │   │   ├── services/
│   │   │   │   └── ServicesPage.tsx
│   │   │   └── settings/
│   │   │       ├── ProjectSettings.tsx
│   │   │       ├── ApiKeys.tsx
│   │   │       └── TeamMembers.tsx
│   │   ├── hooks/
│   │   │   ├── useTraces.ts
│   │   │   ├── useLogs.ts
│   │   │   ├── useMetrics.ts
│   │   │   └── useQuery.ts
│   │   ├── stores/
│   │   │   ├── authStore.ts
│   │   │   ├── projectStore.ts
│   │   │   └── queryStore.ts
│   │   ├── lib/
│   │   │   ├── trpc.ts                  # Cliente tRPC
│   │   │   └── utils.ts
│   │   └── styles/
│   │       └── globals.css
│   │
│   └── server.ts                        # Entry point: Express + tRPC + OTLP
│
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

## Schema do Banco de Dados (PostgreSQL com Particionamento)

### Tabelas de Telemetria (Particionadas por tempo)

```sql
-- Spans (Distributed Tracing)
CREATE TABLE spans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trace_id VARCHAR(32) NOT NULL,
    span_id VARCHAR(16) NOT NULL,
    parent_span_id VARCHAR(16),
    project_id UUID NOT NULL REFERENCES projects(id),

    -- Identificação do serviço
    service_name VARCHAR(255) NOT NULL,
    service_namespace VARCHAR(255),
    service_version VARCHAR(100),

    -- Dados do span
    name VARCHAR(500) NOT NULL,
    kind VARCHAR(20) NOT NULL, -- INTERNAL, SERVER, CLIENT, PRODUCER, CONSUMER
    status_code VARCHAR(20) NOT NULL, -- UNSET, OK, ERROR
    status_message TEXT,

    -- Timestamps (nanoseconds -> stored as bigint)
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    duration_ms DOUBLE PRECISION GENERATED ALWAYS AS (
        EXTRACT(EPOCH FROM (end_time - start_time)) * 1000
    ) STORED,

    -- Atributos flexíveis (JSONB para queries)
    attributes JSONB NOT NULL DEFAULT '{}',
    resource_attributes JSONB NOT NULL DEFAULT '{}',

    -- Events e Links
    events JSONB NOT NULL DEFAULT '[]',
    links JSONB NOT NULL DEFAULT '[]',

    -- Metadados de ingestão
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Índices compostos
    CONSTRAINT spans_project_trace UNIQUE (project_id, trace_id, span_id)
) PARTITION BY RANGE (start_time);

-- Partições automáticas por dia
CREATE TABLE spans_y2024m01 PARTITION OF spans
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
-- ... mais partições criadas automaticamente

-- Logs
CREATE TABLE logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id),

    -- Correlação com traces
    trace_id VARCHAR(32),
    span_id VARCHAR(16),

    -- Identificação do serviço
    service_name VARCHAR(255) NOT NULL,
    service_namespace VARCHAR(255),

    -- Dados do log
    timestamp TIMESTAMPTZ NOT NULL,
    observed_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    severity_number INTEGER NOT NULL, -- 1-24 (TRACE to FATAL)
    severity_text VARCHAR(20),
    body TEXT,

    -- Atributos
    attributes JSONB NOT NULL DEFAULT '{}',
    resource_attributes JSONB NOT NULL DEFAULT '{}',

    -- Metadados
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (timestamp);

-- Metrics (usando modelo de pontos)
CREATE TABLE metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id),

    -- Identificação
    service_name VARCHAR(255) NOT NULL,
    metric_name VARCHAR(255) NOT NULL,
    metric_type VARCHAR(20) NOT NULL, -- GAUGE, COUNTER, HISTOGRAM, SUMMARY
    unit VARCHAR(50),
    description TEXT,

    -- Timestamp e valor
    timestamp TIMESTAMPTZ NOT NULL,

    -- Valores (dependendo do tipo)
    value_int BIGINT,
    value_double DOUBLE PRECISION,

    -- Para histogramas
    histogram_count BIGINT,
    histogram_sum DOUBLE PRECISION,
    histogram_buckets JSONB, -- [{bound: 0.1, count: 10}, ...]

    -- Atributos (labels)
    attributes JSONB NOT NULL DEFAULT '{}',
    resource_attributes JSONB NOT NULL DEFAULT '{}',

    -- Metadados
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (timestamp);
```

### Tabelas de Identidade

```sql
-- Usuários
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    email_verified BOOLEAN DEFAULT FALSE,
    -- Redefinição de senha pendente (no máximo uma por usuário). Só o hash do token é guardado.
    password_reset_token_hash VARCHAR(64),
    password_reset_requested_at TIMESTAMPTZ,
    password_reset_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX users_password_reset_token_hash_idx ON users (password_reset_token_hash);

-- Organizações
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Membros da organização
CREATE TABLE organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL, -- OWNER, ADMIN, MEMBER, VIEWER
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(organization_id, user_id)
);

-- Projetos (ambientes de telemetria)
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    environment VARCHAR(50) DEFAULT 'production', -- production, staging, development
    retention_days INTEGER DEFAULT 30,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(organization_id, slug)
);

-- API Keys para ingestão
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    key_hash VARCHAR(255) NOT NULL, -- SHA256 hash da key
    key_prefix VARCHAR(10) NOT NULL, -- Primeiros caracteres para identificação
    permissions JSONB NOT NULL DEFAULT '["ingest"]', -- ingest, read, admin
    last_used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);
```

### Tabelas de Query/Dashboard

```sql
-- Queries salvas
CREATE TABLE saved_queries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,

    -- Definição da query
    datasets JSONB NOT NULL, -- [{type: 'spans', name: 'lambda-logs'}]
    filters JSONB NOT NULL DEFAULT '[]',
    aggregations JSONB NOT NULL DEFAULT '[]',
    group_by JSONB NOT NULL DEFAULT '[]',
    order_by JSONB NOT NULL DEFAULT '[]',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

-- Dashboards
CREATE TABLE dashboards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    layout JSONB NOT NULL DEFAULT '[]', -- Grid layout
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

-- Widgets do dashboard
CREATE TABLE dashboard_widgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    query_id UUID REFERENCES saved_queries(id),
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- chart, table, stat, histogram
    config JSONB NOT NULL DEFAULT '{}',
    position JSONB NOT NULL, -- {x, y, w, h}
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Alertas
CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    query_id UUID REFERENCES saved_queries(id),

    -- Condição
    condition_type VARCHAR(50) NOT NULL, -- threshold, anomaly, absence
    threshold JSONB, -- {operator: '>', value: 100}

    -- Notificação
    notification_channels JSONB NOT NULL DEFAULT '[]', -- [{type: 'slack', webhook: '...'}]

    -- Estado
    enabled BOOLEAN DEFAULT TRUE,
    last_triggered_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Erros agrupados
CREATE TABLE error_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

    -- Fingerprint para agrupamento
    fingerprint VARCHAR(64) NOT NULL, -- Hash do stack trace normalizado

    -- Dados do erro
    title VARCHAR(500) NOT NULL,
    type VARCHAR(255), -- TypeError, NetworkError, etc
    first_seen_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ NOT NULL,

    -- Contadores
    event_count INTEGER DEFAULT 1,

    -- Estado
    status VARCHAR(50) DEFAULT 'active', -- active, resolved, ignored
    assigned_to UUID REFERENCES users(id),

    -- Metadados
    services JSONB NOT NULL DEFAULT '[]', -- Serviços afetados
    tags JSONB NOT NULL DEFAULT '[]',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(project_id, fingerprint)
);
```

## Índices para Performance

```sql
-- Spans
CREATE INDEX idx_spans_project_time ON spans (project_id, start_time DESC);
CREATE INDEX idx_spans_trace ON spans (trace_id);
CREATE INDEX idx_spans_service ON spans (project_id, service_name, start_time DESC);
CREATE INDEX idx_spans_status ON spans (project_id, status_code, start_time DESC) WHERE status_code = 'ERROR';
CREATE INDEX idx_spans_attributes ON spans USING GIN (attributes jsonb_path_ops);

-- Logs
CREATE INDEX idx_logs_project_time ON logs (project_id, timestamp DESC);
CREATE INDEX idx_logs_trace ON logs (trace_id) WHERE trace_id IS NOT NULL;
CREATE INDEX idx_logs_service ON logs (project_id, service_name, timestamp DESC);
CREATE INDEX idx_logs_severity ON logs (project_id, severity_number, timestamp DESC);
CREATE INDEX idx_logs_body_search ON logs USING GIN (to_tsvector('english', body));

-- Metrics
CREATE INDEX idx_metrics_project_name_time ON metrics (project_id, metric_name, timestamp DESC);
CREATE INDEX idx_metrics_service ON metrics (project_id, service_name, timestamp DESC);
```

## Fases de Implementação

### Fase 1: Fundação (Core Infrastructure)
1. Setup do projeto (Vite + tRPC + Drizzle)
2. Schema do banco de dados com migrations
3. Sistema de particionamento automático
4. Estrutura de domínio (entities, value objects)
5. Autenticação básica (users, login, JWT)

### Fase 2: Ingestão OTLP
1. Servidor OTLP HTTP (/v1/traces, /v1/logs, /v1/metrics)
2. Parsing de protobuf/JSON
3. Batch processing para inserts eficientes
4. Validação de API keys
5. Rate limiting

### Fase 3: API de Consulta
1. tRPC routers para traces, logs, metrics
2. Query builder dinâmico
3. Agregações e group by
4. Paginação eficiente
5. Exportação de dados

### Fase 4: Frontend - Traces
1. Layout base (sidebar, header)
2. Lista de requests/traces
3. Visualização waterfall de spans
4. Detalhes do span (atributos, events)
5. Filtros e busca

### Fase 5: Frontend - Logs & Errors
1. Lista de logs com filtros
2. Detalhe do log estruturado
3. Correlação log -> trace
4. Agrupamento de erros
5. Gestão de erros (resolve, ignore)

### Fase 6: Frontend - Metrics & Dashboards
1. Gráficos de métricas
2. Query builder visual
3. Criação de dashboards
4. Widgets configuráveis
5. Alertas

### Fase 7: Organizações & Multi-tenancy
1. CRUD de organizações
2. Gestão de membros/roles
3. Múltiplos projetos
4. Convites por email
5. Billing hooks (preparação)

### Fase 8: Polish & DevOps
1. Docker compose completo
2. Health checks
3. Métricas internas
4. Documentação
5. Testes E2E

### Fase 9: Recuperação de senha (concluída em 2026-12-03)

Fluxo "esqueci minha senha", no módulo `identity`. Vocabulário em `docs/glossary.md`.

1. [x] Domínio: o agregado `User` guarda a redefinição pendente (`PasswordReset`): validade de 60 minutos, uso único, um pedido novo substitui o anterior, intervalo de 60 segundos entre pedidos
2. [x] Token de 256 bits enviado por e-mail; o banco guarda só o SHA-256 (migração `0003`)
3. [x] Casos de uso `RequestPasswordReset` e `CompletePasswordReset`, com erros como `Either` e status por tipo de erro na borda tRPC
4. [x] Procedures públicas `passwordReset.request` e `passwordReset.complete`; a resposta do pedido é a mesma, exista ou não a conta
5. [x] E-mail pelo Resend; em desenvolvimento sem Resend, o link sai no log do servidor; em produção sem configuração, nada é enviado nem logado
6. [x] Telas `/password-reset` e `/password-reset/complete` e o link "Forgot your password?" no login
7. [x] Testes: unitários, contrato do repositório no fake e no Postgres (`npm run test`, `npm run test:int`), regras de arquitetura e de idioma

Para valer em produção:

- [ ] Publicar a master (o deploy aplica a migração `0003`)
- [ ] Definir no Dokploy `APP_URL` (endereço público do app) e `RESEND_FROM_EMAIL` (remetente de um domínio verificado no Resend). Sem as duas, o pedido de redefinição responde erro e nenhum e-mail sai

Fica para depois:

- [ ] Encerrar as sessões abertas quando a senha muda (o JWT atual é stateless e vale até expirar)
- [ ] Levar o cadastro e o login legados (`auth-router`) para o mesmo padrão: casos de uso, `Either` e a política de senha compartilhada

### Correção: excluir ambiente com telemetria (2026-12-08)

- [x] `projects.delete` respondia 500 quando o ambiente já tinha spans, logs ou métricas: as FKs dessas tabelas eram `ON DELETE no action` (e o banco ainda tinha FKs legadas `*_project_id_fkey`). Migração 0005 troca para `ON DELETE CASCADE` e remove as legadas; teste de integração confere que nenhuma FK para `projects` bloqueia a exclusão
- [x] Criar uma organização pelo cabeçalho já a deixa selecionada: a org nova entra no cache de `organizations.list` antes de ser escolhida, porque o `Layout` voltava para a primeira org do cache quando a atual não estava nele
- [x] Produção caiu (502) no deploy de 2026-12-08: `RESEND_FROM_EMAIL` foi definida no Dokploy como `Nome<e-mail>` e a validação do ambiente só aceitava o e-mail puro. Agora aceita os dois formatos, e o e-mail de reset mantém o nome do remetente quando ele vem na variável
- [ ] Cadastro (`auth.register`) não é atômico: se a org falha (ex.: slug repetido), o usuário fica criado sem org

### Correção: projeto selecionado depois de excluir um (2026-12-08)

- [x] Excluir o projeto atual deixava o próprio projeto excluído selecionado: o front limpava a seleção, mas o `Layout` voltava ao primeiro projeto do cache de `projects.list`, que ainda o tinha. Agora o projeto sai do cache e fica selecionado o próximo da lista, ou o anterior quando o excluído era o último (`project-after-deletion.ts`)
- [x] Uma organização nunca fica sem projeto: excluir o último cria um `Production` na mesma transação, e ele passa a ser o selecionado
- [x] Busca do cabeçalho diz "Search Lumina" (dizia "Search Baselime")
- [x] O rodapé do e-mail de alerta assina "Lumina Observability Platform" (assinava "Baselime")

### Rebranding: Lumina vira Tracklime (2026-12-08)

- [x] Nome trocado no client (título, login, cadastro, busca, alt dos logos, texto dos SVGs), nos e-mails, nas notificações de alerta, no glossário, no nome do pacote e nas fixtures de teste; schema de teste de integração passa a ser `tracklime_test`
- [x] Remetente padrão dos alertas sem `RESEND_FROM_EMAIL`: `alerts@tracklime.io`
- [x] Repositório renomeado para `Doxa-Code/tracklime` (o GitHub redireciona o nome antigo); fonte do app no Dokploy atualizada e conferida com um redeploy
- [x] Projeto no Dokploy renomeado para `tracklime`
- [x] DNS do `tracklime.io`: delegado ao Cloudflare, apontando para o servidor do Dokploy
- [x] Domínio `tracklime.io` no app do Dokploy (Let's Encrypt) e `APP_URL=https://tracklime.io`; `lumina.doxacode.com.br` saiu do app e não responde mais
- [x] Resend: `tracklime.io` verificado numa conta do Resend própria do Tracklime; `RESEND_API_KEY` trocada e o remetente passou para `@tracklime.io` (2026-12-08)
- Fica com o nome antigo de propósito: `appName` dos serviços no Dokploy (trocar recria o serviço), banco e usuário `lumina` do Postgres de produção e a pasta local

### Passron: credenciais de development e production (2026-12-08)

- [x] Projeto `tracklime` no workspace Doxa Code, com os ambientes Development e Production (Staging veio do padrão e está vazio)
- [x] Development: `DATABASE_URL` secreto, injetado pelo gateway (Postgres); o `.env` local guarda só o placeholder; teste de integração e `drizzle-kit migrate` conferidos com `passron run`
- [x] Development com as mesmas chaves da produção: `NODE_ENV`, `PORT`, `OTLP_HTTP_PORT`, `APP_URL` (localhost), `JWT_EXPIRES_IN` e `RESEND_FROM_EMAIL` plain; `JWT_SECRET` próprio de dev com entrega `process`; `RESEND_API_KEY` (a mesma conta da produção) com entrega `proxy`
- [x] Production: as 8 variáveis do Dokploy no cofre; `DATABASE_URL` com injeção Postgres para o host interno do banco; `RESEND_FROM_EMAIL` como plain (o app valida o formato ao subir)
- [x] Imagem em Node 24 com a CLI do Passron; `docker-passron.sh` roda tudo dentro do `passron gateway` quando há `PASSRON_TOKEN` e, sem ele, sobe como antes (tirar o token é o rollback)
- [x] `JWT_SECRET` de production com entrega `process` (o JWT é assinado dentro do processo), trocada pelo MCP sem recriar a variável
- [x] Cofre ressincronizado com o Dokploy depois da troca para `tracklime.io`: `APP_URL=https://tracklime.io` e o remetente novo em production; chave e remetente do Resend atualizados também em development (Resend respondeu 200 pelo gateway)
- [x] Binding do `RESEND_API_KEY` no host `api.resend.com`, injeção `replace`, em development e production (feito pelo MCP); conferido com uma chamada ao Resend pelo gateway (200) e com a simulação: outro host continua negado
- [x] Produção roda dentro do `passron gateway` (2026-12-09): token de serviço `dokploy-production` criado pelo MCP e `PASSRON_TOKEN` no Dokploy; sessão `workload` ativa; migração e servidor conectam no Postgres pelo binding; e-mail de redefinição de senha saiu pelo Resend via gateway (200)
- [x] `DATABASE_URL`, `JWT_SECRET` e `RESEND_API_KEY` saíram do env do Dokploy; lá ficaram `PORT`, `JWT_EXPIRES_IN`, `NODE_ENV`, `RESEND_FROM_EMAIL`, `APP_URL` e `PASSRON_TOKEN`
- [x] Remetente dos e-mails: `Fernando da Tracklime<no-reply@tracklime.io>` (Passron nos dois ambientes e Dokploy)
- Rollback: tirar o `PASSRON_TOKEN` não basta mais, porque os segredos saíram do Dokploy. É preciso devolvê-los ao env do Dokploy (o workspace não permite revelar segredos: liberar a revelação ou gerar valores novos)

### Correção: cards de seção em Settings (2026-12-08)

- [x] Os cards de seção mostravam uma faixa vazia embaixo: o grid esticava o card e sobrava espaço abaixo da borda do `CardHeader`. Agora o cabeçalho ocupa o card inteiro e não tem borda inferior, o conteúdo fica centralizado na vertical e o link cobre o card todo

### Homepage pública com 3D (2026-12-08)

- [x] `/` é uma homepage pública (`pages/landing`), aberta também para quem está logado: hero com um globo 3D (three.js) de serviços com requisições correndo entre eles (arcos vermelhos = falhando), letreiro dos sinais, funcionalidades, "como funciona" com o `.env` do exporter OTLP (`http/json` + `x-api-key`, endpoint = origem atual) e chamada final
- [x] O painel saiu de `/` e foi para `/overview` (`lib/app-paths.ts`); login, cadastro, rotas públicas com sessão, exclusão de projeto e o item "Overview" da sidebar levam para lá. Logado, a homepage troca "Start for free"/"Sign in" por "Open dashboard"
- [x] three.js carrega sob demanda num chunk próprio, só na homepage; o globo para fora da tela, fica parado com `prefers-reduced-motion` e mostra um aviso sem WebGL. Cores lidas dos tokens do design system
- [x] Referências do Dribbble pela busca (o site bloqueia acesso automatizado, então só títulos e descrições): 3D Cloud Monitoring Dashboard (Jamie Fang), Globe network animation (Milkinside), Neo Brutalist Hero Section (Rokas), Website Monitoring Hero (Morva Labs)
- [ ] Links antigos para `/` de quem estava logado agora abrem a homepage, não o painel

### Árvore do trace como grafo (2026-12-08)

- [x] A visão "Tree" do detalhe do trace virou um grafo de cima para baixo, no modelo do print de referência: um card por span (ícone colorido da tecnologia, primeira palavra apagada e o resto em destaque), conectores ortogonais com cantos arredondados e fundo pontilhado
- [x] Layout por contorno (`components/traces/trace-tree-layout.ts`): pai centrado sobre os filhos, irmãos em ordem de início e subárvores encaixadas, para um irmão pequeno ficar colado a um vizinho cujos filhos se espalham por baixo. Rótulo do span em `span-label.ts`. Os dois com teste
- [x] Span com erro fica com borda e texto vermelhos; o selecionado, com borda na cor primária. Duração, tecnologia e erro vão no tooltip e no `aria-label` do nó
- [x] Sem expandir/recolher subárvore (o print não tem)
- [x] Segunda rodada, pelo print completo: ícones de worker (fetch), durable object e queue; setas na ponta dos conectores; card com borda, sombra e texto em semibold; nó de 288 px
- [x] `TraceCanvas` (`components/traces/trace-canvas.tsx`): nome da entrada com a barra na cor primária e o início em UTC até o milissegundo; canvas pontilhado que arrasta; zoom in/out, travar e ajustar à tela flutuando no canto inferior esquerdo (`trace-canvas-zoom.ts`, com teste); detalhe do span clicado ao lado. A página do trace usa o canvas na visão Tree; o zoom da página ficou só para o Waterfall
- [x] Trace aberto dentro da lista (`components/traces/trace-list.tsx`): na tela Requests, a linha (Timestamp UTC, Entry, Spans, Duration, Issues) abre o trace logo abaixo dela, com botão para a página do trace. O trace aberto fica na URL (`?trace=<id>`, `hooks/use-open-trace.ts`). As colunas Service, Environment e Status saíram da lista; o serviço aparece ao lado do nome
- [x] Query Builder: aba "Traces" quando a fonte é traces, com a mesma lista. Usa o `traces.list` existente: a query entra pelo intervalo de tempo e pelos filtros que a lista entende (service =, status =, name contém); os outros aparecem num aviso (`pages/queries/query-trace-filters.ts`, com teste). Sem mudança no servidor
- [ ] Filtrar a lista de traces por qualquer filtro da query exige mudar o `traces.list`, que ainda está no layout legado (`src/interface`): migrar o módulo antes
- [ ] Conferir com um trace real grande (centenas de spans) no app logado: a verificação visual e de interação foi num harness isolado, com spans de exemplo e o tRPC simulado

### Tela de erros no layout de referência (2026-12-08)

- [x] Módulo `src/server/modules/errors` no layout obrigatório (domain, application, infra), no lugar do router legado `src/interface/trpc/routers/errors.router.ts`. Termos no glossário (seção Erros)
- [x] Grupo de erros como agregado (`ErrorGroup`): status, responsável, eventos, primeira/última vez vista e impressões digitais juntadas. Assinatura e impressão digital iguais às do código antigo, então os grupos já gravados continuam valendo
- [x] Sincronização reconta os eventos a partir dos spans com erro (antes somava de novo a cada abertura da tela) e grava só os grupos abertos ou alterados, sem mexer em status nem responsável
- [x] Juntar grupos: o destino (o selecionado com mais eventos) leva as impressões digitais dos outros (`merged_fingerprints`, migração 0006) e eles são apagados
- [x] Atribuir a um membro da organização do projeto (coluna `assigned_to`, que já existia); quem não é membro recebe `ASSIGNEE_NOT_MEMBER`
- [x] Tela nova (`pages/errors/errors-page.tsx`): card "Total number of errors" com as últimas 24 h, variação contra as 24 h anteriores e histograma por hora; abas Active/Ignored/Resolved com contagem; filtro de serviço e busca; tabela com seleção em massa (Resolve/Ignore/Reopen, Merge), ordenação (last seen, first seen, events), histograma 24 h por grupo, eventos, responsável e paginação. Aba, filtros, ordem e página na URL (nuqs). Ações otimistas com rollback e toast no erro
- [x] Componentes reutilizáveis: `Checkbox` (com estado parcial), `Tabs` com contagem, `BarSparkline`, `Pagination` e o hook `useDebouncedValue`
- [x] Conferido no app logado com dados de teste (157 spans de erro): resolver, atribuir, juntar, filtros pela URL e largura de celular. Dados de teste apagados no fim
- [ ] A sincronização lê todos os spans com erro do projeto a cada abertura da tela (como antes); com muito volume, vale passar para um job em background ou sincronizar só desde a última vez
- [ ] Grupo resolvido que volta a ter ocorrências não reabre sozinho (regressão)
- [ ] O cabeçalho do app (seletor de organização e ambiente) estoura a largura no celular; não é desta tela

### Distributed tracing no modelo da Baselime (2026-12-08)

Referência: baselime.io/product/distributed-tracing. Já havia ingestão OTLP, waterfall, árvore em canvas, service map sem arestas e docs de instrumentação. Faltava ir de qualquer span aos logs dele, ver os efeitos downstream e ver quem chama quem.

- [x] Módulo `src/server/modules/tracing` no layout obrigatório; termos na seção "Tracing distribuído" do glossário
- [x] Dependência entre serviços (`ServiceDependency`): chamadas de um serviço a outro tiradas dos pares pai → filho de spans, com total, falhas (span do callee com `ERROR`), taxa de erro e duração média. Chamada dentro do mesmo serviço não conta. Período de no máximo 7 dias (`SERVICE_MAP_PERIOD_INVALID`, 400)
- [x] Procedures novas: `services.dependencies({ from, to })` e `spans.logs({ traceId, spanId })` (até 100 logs, do mais antigo ao mais novo, com aviso quando há mais). Leitura em `DrizzleTracingTelemetry` (self-join de `spans` pelo índice único projeto + trace + span), com teste de integração. Sem migração
- [x] Service map desenha as arestas (setas na direção da chamada) e o painel do serviço lista upstream e downstream com chamadas, % de erros e latência média. Aresta para serviço sem nó no período fica de fora
- [x] Detalhe do span: aba Logs com os logs do span (antes era um placeholder) e bloco "Downstream" na aba Span: quantos spans abaixo, serviços tocados, quantos falharam, onde a falha começou (o span com erro mais fundo) e o mais lento, com clique que abre esse span. Vale na visão Tree e na Waterfall
- [x] Conferido no app logado (servidor numa porta própria, num worktree do HEAD) com um trace de 4 spans em 4 serviços e logs correlacionados: downstream, salto para a origem da falha, logs do span, estado sem logs, 3 arestas no mapa e o painel do serviço. Dados de teste apagados no fim
- [ ] Clicar num log na aba Logs do trace ainda não abre o span dele (a correlação log → span do item 4 das decisões técnicas)
- [ ] Os logs do span não têm link para a tela de Logs filtrada pelo trace: a tela de Logs está sendo reescrita no módulo `logs`
- [ ] No service map, as setas ficam curtas quando os nós são grandes (distância fixa de 150 px no layout de força do componente `ServiceMap`)
- [ ] Alertas sobre traces e análise em tempo real (perguntas da página da Baselime) não entraram

### Alertas no modelo da Baselime (2026-12-08)

Módulo `alerts` (`src/server/modules/alerts`). Vocabulário em `docs/glossary.md`, seção "Alertas".

- [x] O alerta é uma query (dataset traces, logs ou metrics, filtros e agrupamento) mais um cálculo (`COUNT`, `AVG`, `SUM`, `MIN`, `MAX`, `P50`, `P95`, `P99` de uma coluna ou de um atributo `@chave`), um threshold, uma janela, uma frequência, canais e severidade. Definição e validação compartilhadas em `src/shared/alert-definition.ts`
- [x] Agregado `Alert` (estados ok, pending, firing e silenced) e `AlertCheck` (um valor por grupo, triggered quando algum grupo passa do threshold)
- [x] Casos de uso `CheckAlert` (prévia sem salvar), `SaveAlert`, `GetAlert` (últimos 6 checks e histórico) e `RunAlertChecks` (o scheduler roda a cada minuto os alertas vencidos e notifica quando o alerta começa a disparar)
- [x] Tabela `alert_checks` com retenção de 7 dias e coluna `window_minutes` (migração 0008). Alertas antigos são lidos como a query equivalente
- [x] Dois checadores ao mesmo tempo (por exemplo, dois containers num deploy) gravam o check uma vez só e notificam uma vez: o check só é gravado sobre o último que o checador leu
- [x] Página do alerta (`/alerts/new` e `/alerts/:alertId`): painel com seções recolhíveis, Check alert, Save alert, faixa dos últimos checks, gráfico por grupo com o threshold sombreado, tabela por grupo, Enabled e History
- [x] "Notify me" no Query Builder (abre o rascunho com a query) e na tela de erros (rascunho de contagem de erros por serviço)
- [x] Conferido no app logado, num worktree com servidor próprio: check, save, get, erro de campo inválido, check do scheduler (o alerta passou a firing), Notify me e Save pela UI. Dados de teste apagados no fim
- [ ] Um alerta silenced não sai de silenced sozinho (nada encerra o silêncio)
- [ ] Alertas antigos de `error_rate` viram contagem de spans com erro, não taxa
- [x] O botão "Create alert" na tela de logs (feito junto com os logs, seção abaixo)

### Logs no modelo da Baselime (2026-12-08)

Módulo `logs` (`src/server/modules/logs`). Vocabulário em `docs/glossary.md`, seção "Logs".

- [x] `LogQuery`: texto, frases, regex, comparações em qualquer campo ou atributo (inclusive aninhado), existência, nível e negação, com limite de 1000 caracteres e 20 cláusulas. Erros com `LOG_QUERY_INVALID` e o trecho onde a busca falhou
- [x] Período da busca (`logSearchPeriod`): última hora por padrão, até 31 dias; histograma com no máximo 60 barras
- [x] Casos de uso `SearchLogs` (paginação por timestamp e id), `GetLogHistogram`, `ListFieldValues`, `ListLogFields`, `DraftLogAlert`, `IngestLogs`, `ApplyLogRetention` e as regras de descarte (List, Add, Remove)
- [x] Busca no Postgres com `@>` nos índices GIN, `#>>` para campos aninhados e `~*` para regex; regex inválida vira erro de busca, não 500
- [x] Logs estruturados: corpo JSON vira atributos, kvlist do OTLP vira objeto
- [x] Regras de descarte por serviço, nó ou campo (tabela `log_drop_rules`, migração 0010), até 50 por projeto, aplicadas na ingestão OTLP
- [x] Retenção dos logs aplicada todo dia às 03:30 UTC pelo scheduler, pela `retention_days` de cada projeto
- [x] Tela de logs refeita: busca, períodos, ao vivo, histograma com zoom, painel de campos, log expandido com filtros, paginação e "Create alert". Links antigos (`serviceName`, `severity`, `search`, `attr`) viram a busca
- [x] Conferido no app logado: ingestão OTLP, buscas, histograma, campos, alerta a partir da busca, regras de descarte e erro de busca inválida. Dados de teste apagados no fim
- [ ] Retenção de spans e métricas (hoje só os logs são apagados)
- [ ] Índice de trigramas para a busca de texto (hoje ILIKE no corpo e em `attributes::text`, sem índice)
- [ ] Regras de descarte podem ser mudadas por qualquer membro do projeto; restringir a admins
- [ ] `deleteExpired` devolve os ids apagados, pesado em apagamentos grandes; apagar em lotes
- [ ] O alerta criado da busca leva no máximo 20 filtros

### Dashboards no modelo da Baselime (2026-12-08)

Referência: baselime.io/product/dashboards. Módulo `dashboards` (`src/server/modules/dashboards`), no lugar do router legado `dashboards.router.ts`, nas mesmas tabelas (`dashboards_extended`, `dashboard_widgets_extended`), sem migração. Vocabulário em `docs/glossary.md`, seção "Dashboards".

- [x] Agregado `Dashboard` com os widgets: nome de 1 a 255 caracteres, adicionar, mudar, arranjar (todos ou nenhum) e remover widget, duplicar numa cópia privada de quem duplica. Erros `DASHBOARD_NOT_FOUND`, `WIDGET_NOT_FOUND`, `DASHBOARD_NAME_INVALID`, `WIDGET_QUERY_REQUIRED` e `DASHBOARD_OWNER_ONLY`
- [x] Visibilidade `private`/`team`: privado só o dono vê (para os outros, 404); do time, todo membro do projeto vê e edita, mas só o dono troca a visibilidade (403). Dashboard antigo sem dono é do time, e quem o torna privado vira o dono; `public` antigo vira `team`
- [x] Widget de query: a mesma query do alerta (dataset, filtros, cálculo, agrupamento), lida pelo `AlertQueryRunner`, em linha, área ou barras empilhadas. Campos de query extraídos do painel de alerta (`components/alerts/query-fields.tsx`) e usados nos dois
- [x] Período do dashboard (15m a 30d, padrão 24h) na URL (`?range=`, nuqs), então o link compartilhado mostra o mesmo período
- [x] Drill-down: clicar num ponto do widget de query abre os traces ou logs daquele intervalo, com os filtros da query que a tela de destino entende e os valores do grupo do ponto; os filtros que não dá para levar aparecem listados
- [x] "Create alert" no menu do widget de query abre `/alerts/new` com a query e o título do widget
- [x] Controle de compartilhamento na tela do dashboard (privado/time, otimista) e botão de copiar o link quando é do time
- [x] Conferido no servidor real (porta própria, procedures tRPC com dois membros da mesma organização e spans ingeridos por OTLP): criar, widget de query com dados por grupo e só erros, privado invisível ao outro membro (404), compartilhar, 403 ao trocar visibilidade sem ser dono, edição pelo time, duplicar, arranjar e remover. Dados de teste apagados no fim
- [ ] A tela não foi conferida num browser (gráfico, clique do drill-down, menu "Create alert", seletor de período e de visibilidade): pedir QA
- [ ] O repositório grava o dashboard e os widgets em sequência, sem transação (o `Database` do kernel não expõe `transaction`)
- [ ] Widgets de tipos que o módulo não conhece são descartados ao carregar o dashboard
- [ ] Drill-down para logs leva o período por `from`/`to`; conferir quando a tela de logs nova ler esses parâmetros
- [ ] `auth.register` sem `organizationName` dá 500 quando o slug da organização gerada já existe, e deixa o usuário gravado sem organização (achado na conferência, fora deste módulo)

### Centro de suporte: do usuário final ao help desk (2026-12-08)

Pedido: o que falta para o Tracklime ser um centro de observabilidade e de ajuda ao suporte (itens 1 a 8). O item 4 (fluxo de trabalho dos erros) ficou com outra sessão.

- [x] 1. Filtros por atributo (`chave=valor`) em traces e logs; páginas de usuário final (`/end-users`, `/end-users/:identifier`) e de sessão do navegador (`/sessions/:sessionId`) com a linha do tempo (módulo `support`)
- [x] 2. Busca global (⌘K): trace id, span id, e-mail ou texto levam a trace, usuário final, grupo de erros, serviço, requisição ou log
- [x] 3. Links compartilháveis: período e filtros na URL e botão "Copy link" nas telas de suporte
- [x] 5. Deploys e versões (módulo `deployments`): `POST /v1/deployments` (chave `ingest`), versão nova detectada nos spans (`service.version`), tela Deployments com requisições, falhas e erros novos depois de cada versão
- [x] 6. SDK de navegador (módulo `browser`): `/sdk/browser.js` e `/sdk/browser-recorder.js` (erros, requisições, logs, usuário e sessão), source maps (`POST /v1/sourcemaps`) com a pilha simbolizada no span, gravação de sessão (`POST /v1/recordings`, rrweb) com replay na página da sessão; arquivos no S3 (MinIO de development no Dokploy)
- [x] 7. Uptime (módulo `uptime`): monitores HTTP checados a cada minuto, caem depois de 2 falhas seguidas e avisam os canais dos alertas. Status page pública (módulo `status-pages`) em `/status/:slug`, com 90 dias de uptime e incidentes. Runbooks (módulo `runbooks`) em Markdown, mostrados com os grupos de erros pela regra (texto do erro e/ou serviço) ou fixados à mão
- [x] 8. Página do grupo de erros (`/error-groups/:id`, link na lista de erros e na busca global) com a ocorrência mais recente (usuário final, sessão, release, pilha), runbooks com fixar/desafixar, help desk e assistente
- [x] 8. Help desk genérico (módulo `helpdesk`): webhook https por projeto em `/settings/helpdesk`, assinado com HMAC-SHA256 (`X-Tracklime-Signature: sha256=...`), segredo `whsec_` gerado e trocável; "Send to help desk" grava o `ticketUrl` da resposta, e dá para ligar um ticket aberto à mão
- [x] 8. API de contexto: `GET /v1/end-users/:identifier/context` com chave `read` (a tela de API Keys passou a escolher `ingest` ou `read`)
- [x] 8. Assistente (módulo `assistant`, Azure AI `gpt-5.4-mini` pela API v1 de chat completions): explica um grupo de erros (com os runbooks) e resume a linha do tempo de um usuário final ou sessão no período da tela. A telemetria vai ao modelo como dado, entre `<telemetry>`. Sem `AZURE_OPENAI_*` o painel some
- [x] Conferido com o app rodando: 27 passos ponta a ponta (ingestão, grupo de erros, help desk assinado, assistente na Azure, API de contexto com chaves `read`/`ingest`/sem chave, uptime, status page pública, deploy, SDK) e as telas do grupo de erros e do help desk num Chrome logado; dados de teste apagados
- [ ] MinIO/S3 de produção: sem `S3_*` em produção, source maps e gravações respondem `FILE_STORAGE_UNAVAILABLE`
- [ ] Variáveis `AZURE_OPENAI_*` e `APP_URL` (links de volta no ticket) na produção
- [ ] `@aws-sdk/s3-request-presigner` entrou nas dependências e talvez não seja usado
- [ ] O resumo do grupo de erros acha a ocorrência mais recente pela mensagem (igual, ou o começo até o primeiro número): mensagens muito genéricas podem trazer o span de outro grupo do mesmo serviço

### Docs públicos, fora da aplicação (2026-12-08)

- [x] `/docs` é um site público (`pages/docs/docs-layout.tsx`), fora do shell autenticado: cabeçalho no estilo da homepage com "Instrumentation" e "Browser SDK" e os botões de entrar (ou "Open dashboard", logado). `/docs` leva a `/docs/instrumentation`; `/docs/browser` continua no mesmo endereço. Caminhos em `lib/app-paths.ts` (`DOCS_PATH`, `INSTRUMENTATION_DOCS_PATH`, `BROWSER_SDK_PATH`)
- [x] Na aplicação, o item "Browser SDK" da sidebar virou "Docs", que abre o site numa aba nova; os links de API Keys e do Overview para os exemplos também abrem numa aba nova (a chave recém-criada continua na tela). A homepage ganhou o link "Docs" no cabeçalho. Logo dos públicos em `components/layout/site-logo.tsx`
- [x] A tabela de source maps enviados, que é dado do projeto, saiu do Browser SDK e foi para a tela de Deployments (`pages/deployments/source-maps-card.tsx`)
- [x] Os exemplos de instrumentação apontam para a origem que serve os docs, não mais para `localhost:3000` (`instrumentation-example-code.ts`, com teste)
- [x] Realce de sintaxe do `CodeBlock` numa passada só (`components/ui/highlight-code.ts`, com teste): o `//` de uma URL dentro de uma string virava comentário e o marcador interno `__PLACEHOLDER_n__` aparecia na tela
- [x] Conferido no build servido localmente: `/docs` e `/docs/browser` abrem sem login, com o cabeçalho e as URLs certas
- [ ] Sidebar, API Keys, Overview e Deployments (card de source maps) não foram conferidos num browser logado: o backend não subiu nesta conferência
- [x] Typecheck e lint de volta a zero, com erros que vinham de trabalho pendente em outros módulos: `Database` do kernel ganhou `transaction` (sem depender do schema), o que o repositório de status pages já usava; o assistant tipa os erros com `AppError<ErrorCode>`; os formulários de help desk e status page seguem o dado carregado durante o render, não num efeito; imports e variáveis sem uso removidos
- [x] Uma página por feature em `/docs/features/:slug` (21 features em 5 grupos: Observe, Investigate, Alert and report, Support, Project), com resumo, onde fica no app, seções e "Read next". `/docs` abre a lista de features. Conteúdo em `pages/docs/feature-docs.ts` (com teste: endereços únicos, links "Read next" válidos, nenhum grupo vazio), conferido contra o glossário, o parser da busca de logs e as telas
- [x] Docs com barra lateral (Get started + features por grupo); em tela pequena, uma linha de navegação com rolagem abaixo do cabeçalho
- [x] `/docs/instrumentation` redesenhada (`pages/docs/instrumentation-page.tsx`, no lugar de `InstrumentationExamplesPage.tsx`): sem a segunda barra lateral dentro do layout dos docs; coluna de leitura igual às outras páginas, com "Before you start" (API key em `API_KEYS_PATH` e os endpoints OTLP com a origem real), grade de linguagens, abas dos exemplos, código e notas. Linguagem e exemplo na URL com nuqs (`?language=go&example=go-grpc`), conteúdo em `instrumentation-examples.ts` (com teste: exemplo da URL, volta para o primeiro quando falta ou é de outra linguagem). Conferido no browser em 1440 px e 375 px
- [x] Docs em largura total (`DocsArticle` sem `max-w-3xl`); as grades de cards de features e "Read next" passam a 3 colunas a partir de `xl`
- [x] Guia `/docs/queries` (`queries-guide.ts`, `queries-page.tsx`, no "Get started"): busca de logs (palavras, frases, regex, campos, operadores, níveis, limites, receitas), query de alertas e dashboards (datasets, campos, `@atributo`, operadores, cálculo, grupos, exemplos), o que o Query builder aplica hoje e a busca global. Os 25 exemplos de busca de logs conferidos contra o `LogQuery.parse`. Seções com âncora e índice "On this page"; crases viram código inline (`docs-text.ts`, `docs-sections.tsx`, com teste), também nas páginas de feature
- [x] llms.txt: `/llms.txt` (índice no formato llms.txt), `/llms-full.txt` (tudo num arquivo) e uma versão `.md` de cada página (`/docs/queries.md`, `/docs/features/logs.md`...), gerados do mesmo conteúdo dos docs (`llms-txt.ts`, com teste). Em dev a rota gera a cada requisição pelo Vite; no build, `npm run build:docs-text` grava `dist/docs-text.json`, servido por `kernel/infra/drivers/http/docs-text-router.ts` com a origem de cada requisição no lugar de `DOCS_ORIGIN_SENTINEL` (`shared/docs-origin.ts`). Links na barra lateral dos docs. Conferido no build servido localmente
- [x] Print da tela do app em cada página de feature (22, em `client/assets/docs-screens/<slug>.webp`, 1,3 MB no total; `docs-screens.ts` com teste de que toda feature tem print). Tirados com uma conta de teste e dados de exemplo enviados por OTLP e tRPC ao banco de dev; a conta, a organização e o projeto foram apagados depois
- [x] Prints refeitos depois da correção da barra de busca do cabeçalho (a anterior quebrava o texto em duas linhas); mesma conta de teste, apagada depois
- [x] Prints menores na página: no máximo 768 px de largura (`max-w-3xl`), e o clique abre a imagem inteira
- [x] Métricas: o "Current" de cada métrica (`metrics.list`) vinha de uma subquery que comparava a linha com ela mesma e devolvia o último ponto de qualquer métrica (a duração P95 aparecia com o valor da memória, e a tendência com +146197298%); agora é o último ponto da própria métrica no período (`ARRAY_AGG ... ORDER BY timestamp DESC`). Conferido no app com dados de exemplo; o router usa o `db` global e não tem teste de integração
- [x] Métricas: valores formatados pela unidade (`client/lib/metric-value.ts`, com teste): bytes em KB/MB/GB, `ms`/`s` como duração, números grandes abreviados (11.59K); cards, painel, tabela e eixo do gráfico deixam de estourar. Resumo dos pontos em uma coluna no celular. Print da tela refeito
- [x] Guia do servidor MCP em `/docs/mcp` (EN e PT, em "Get started"): endereço, como conectar Claude (claude.ai e Desktop), Claude Code, Cursor, VS Code e outros clientes (descoberta OAuth e endpoints), o que cada escopo permite, as tools e como chamá-las (`projectId` via `organizations_list` → `projects_list`), exemplos de perguntas, Connected apps e revogação. Dois prints (consentimento e Connected apps), tirados com o fluxo OAuth real (registro, PKCE, consentimento, troca do código: 116 tools com escrita, 61 só leitura). Entra no llms.txt (`/docs/mcp.md`). A página de guia virou um componente (`docs-guide-page.tsx`) usado também pelo de Queries
- [ ] Os prints envelhecem quando as telas mudam: refazer com o seed e o script de captura
- [ ] O Query builder roda um motor próprio (`interface/trpc/routers/queries.router.ts`) que ignora a maior parte dos filtros e agrupamentos, calcula só sobre a duração ou o valor e troca percentis por máximo ou média; o guia documenta isso. Trocar pelo motor das queries de alerta (`alert-query-sql.ts`) acabaria com a diferença
- [ ] A ingestão de traces grava o `kind` do span deslocado em um (`getSpanKind` indexa `['INTERNAL', 'SERVER', ...]` pelo número do OTLP, em que 1 é INTERNAL e 2 é SERVER): um span SERVER fica CLIENT
- [ ] A ingestão de traces escreve no log todos os headers da requisição, inclusive o `Authorization` com a API key
- [ ] As telas do app ainda não têm link "Learn more" para a página da feature correspondente
- [ ] Os docs ainda vivem no mesmo app (mesmo domínio, mesmo bundle). Se for para um subdomínio próprio (ex.: docs.tracklime.io) ou um gerador de site estático, é outra tarefa

### Docs em português (2026-12-09)

- [x] Seletor EN/PT no cabeçalho dos docs (`docs-locale.ts`, store persistida); sem escolha salva, o idioma vem do navegador (`docsLocaleOf`, com teste). O `lang` da página acompanha o idioma
- [x] Conteúdo traduzido: as 22 páginas de features (`feature-docs-pt.ts`, seção a seção, herdando o código do inglês), o guia de queries (`queries-guide-pt.ts`, com os comentários dos exemplos), o Browser SDK (textos e comentários dos snippets) e os títulos, descrições e notas dos exemplos de instrumentação (`instrumentation-examples-pt.ts`; o código fica igual). Textos das telas em `docs-copy.tsx`
- [x] Os rótulos do app (Sidebar, Settings, "Create alert", "Notify me"...) ficam como o app mostra, em inglês
- [x] Âncoras das seções sem acento (`sectionId` normaliza), para os títulos em português
- [x] Menu sem quebra de linha: itens com `whitespace-nowrap`, rótulo curto (`navTitle`) para títulos longos, e teste que limita o tamanho dos nomes e dos títulos de grupo nos dois idiomas
- [x] Conferido no Chromium com `pt-BR`: lista de features, página de feature, instrumentação e troca para EN
- [ ] `llms.txt`, `llms-full.txt` e os `.md` das páginas continuam só em inglês
- [ ] O botão "Copy" dos blocos de código vem do `CodeBlock` do app e continua em inglês

### Correção: checkbox e selects no estilo da plataforma (2026-12-08)

- [x] O `Checkbox` marcado não mostrava o check: o ícone vinha de uma classe `bg-[url(...)]` com espaços dentro do SVG, que o Tailwind parte em várias classes e nunca gera. Agora o check (ou o traço, no estado parcial) é um ícone do lucide sobre o input, que fica preenchido com a cor primária; o `className` vai na caixa
- [x] O último checkbox nativo (Channels, "Enable channel immediately") passou a usar o `Checkbox`
- [x] Os `<select>` nativos de Settings (environment), Query Builder (agregação, campo, filtros, período) e Service Map (período) viraram `ChoiceSelect`; não sobra nenhum `<select>` nem checkbox nativo em `src/client`
- [x] `ChoiceSelect` ganhou `placeholder`: um valor que não está entre as opções (ex.: o campo `*` da agregação) mostra o placeholder em vez de um gatilho vazio
- [x] `Select`: borda primária no hover e aberto, placeholder esmaecido, chevron que gira ao abrir e item selecionado em primária
- [x] Conferido num screenshot dos componentes renderizados com o CSS do build: desmarcado, marcado, parcial, desabilitado e o placeholder do select
- [ ] A lista aberta do select e as telas (Settings, Query Builder, Service Map, Channels) não foram abertas num browser logado

### Servidor MCP com OAuth (2026-12-09)

Pedido: um servidor MCP com tudo que a plataforma oferece e com OAuth de conexão. Módulo `mcp` (`src/server/modules/mcp`). Vocabulário em `docs/glossary.md`, seção "MCP".

- [x] Domínio: `McpScopes` (`read` sempre; `write` libera mutations), `OAuthClient` (redirect URIs https, http só em loopback ou esquema privado, sem fragmento, até 10), `AuthorizationCode` (10 minutos, uso único, PKCE S256) e `McpConnection` (access token de 1 h e refresh token de 30 dias, os dois trocados a cada refresh; tokens guardados só como hash)
- [x] Casos de uso `RegisterOAuthClient`, `ReviewAuthorizationRequest`, `ApproveAuthorization`, `DenyAuthorization`, `ExchangeAuthorizationCode`, `RefreshMcpTokens`, `AuthenticateMcpRequest`, `ListMcpConnections` e `RevokeMcpConnection`
- [x] Tabelas `oauth_clients`, `oauth_authorization_codes` e `mcp_connections` (migração 0011), com teste de integração dos repositórios
- [x] Endpoints OAuth: metadados (RFC 8414 e RFC 9728), registro dinâmico (RFC 7591) em `/oauth/register`, `/oauth/token` (authorization_code e refresh_token; cliente público ou com segredo por Basic ou formulário). `/oauth/authorize` é a tela de consentimento do SPA, sem poder ser aberta num frame
- [x] Servidor MCP em `POST /mcp` (Streamable HTTP sem sessão): cada procedure do app router vira uma tool (`traces.list` → `traces_list`), com descrição, schema de entrada e anotações de leitura, escrita e destrutiva; as de projeto pedem `projectId`. Ficam de fora login, registro, conta, redefinição de senha e as próprias procedures do MCP. A chamada roda pelo caller do tRPC com o contexto do usuário da conexão, então as mesmas regras de acesso valem
- [x] Sem token, o `/mcp` responde 401 com `WWW-Authenticate` apontando os metadados do recurso, e o cliente MCP descobre o OAuth sozinho
- [x] Telas: consentimento (manda ao login com `next` e volta), Settings → Connected apps (endereço, comando do Claude Code, lista e revogação otimista). O login passou a respeitar `?next=`
- [x] Correção achada na conferência: `queries.*` usava `protectedProcedure` e lia `ctx.project!`, dando 500 sem projeto; passou a `projectProcedure`
- [x] Conferido no build de produção servido localmente: metadados, 401, registro, consentimento, troca do código (código reusado recusado), 116 tools, chamadas reais (traces, erros, organizações, runbooks), refresh (token antigo recusado) e revogação; num Chrome headless, a ida ao login, o consentimento com redirect e a página Connected apps. Dados de teste apagados no fim
- [ ] Produção: precisa do push (deploy e migração 0011) e de `APP_URL`; sem `APP_URL` o servidor sobe sem o MCP e avisa no log
- [ ] Sem limite de requisições em `/oauth/register` e `/oauth/token`
- [ ] Códigos de autorização vencidos e não usados ficam na tabela; falta uma limpeza periódica
- [ ] Refresh token reusado não derruba a conexão (detecção de reuso)
- [ ] Não foi testado com um cliente MCP real (Claude Code ou Claude Desktop) contra o servidor publicado

### Conta do usuário: perfil e senha (2026-12-08)

Pedido: faltava uma página para o usuário editar os próprios dados e a senha. Vocabulário novo em `docs/glossary.md` (conta, perfil, nome, renomear, trocar e-mail, trocar senha, senha atual).

- [x] Domínio: `User.rename` (1 a 255 caracteres, sem espaços nas pontas), `User.changeEmail` (e-mail novo começa não verificado) e `User.changePassword` (encerra a redefinição pendente e as sessões iniciadas antes); o `updatePassword` sem uso saiu
- [x] `UserRepository.findById` (contrato no fake e no Postgres) e `PasswordHasher.verify`
- [x] Casos de uso `UpdateProfile` (trocar o e-mail pede a senha atual e recusa e-mail de outro usuário) e `ChangePassword` (pede a senha atual); erros novos `USER_NAME_INVALID`, `USER_NOT_FOUND`, `CURRENT_PASSWORD_INCORRECT`, `EMAIL_TAKEN` e `USER_CHANGED_MEANWHILE`, com mensagem no client
- [x] Procedures protegidas `account.updateProfile` e `account.changePassword`; a troca de senha responde um token de sessão novo, porque a senha nova encerra também a sessão de quem trocou
- [x] Tela `/account` (`pages/account/account-page.tsx`), aberta pelo menu do avatar no cabeçalho (que ganhou "Account" e "Sign out"): card de perfil (o campo de senha atual aparece só quando o e-mail muda) e card de senha; erros do servidor aparecem sob o campo certo (`account-form.ts`, com teste)
- [x] Conferido no build servido localmente com um usuário de teste (apagado depois): pela API, todos os casos de erro e a sessão antiga respondendo 401 depois da troca; no browser, login → menu → `/account`, erro de senha atual sob o campo, troca de senha e, depois de recarregar, o perfil salvo com o token novo
- [ ] Sem limite de tentativas da senha atual: quem tem uma sessão aberta pode tentar senhas em `account.changePassword` (o bcrypt com custo 12 só torna isso lento)
- [ ] Dois usuários trocando para o mesmo e-mail ao mesmo tempo: a unique do banco barra o segundo, mas a resposta é 500 (`UNEXPECTED_ERROR`) em vez de `EMAIL_TAKEN`
- [ ] Não há verificação de e-mail: o e-mail trocado fica `emailVerified = false` e nada o verifica ainda
- [ ] Avatar: a coluna existe, mas não há upload (precisaria do S3)

### Fase 11: Endurecimento da recuperação de senha (concluída em 2026-12-03)

- [x] Pedido responde igual quando o e-mail não sai e antes de gravar/enviar (sem revelar conta por resposta ou tempo)
- [x] Trocar a senha encerra as sessões abertas antes dela (`users.password_changed_at`, migração 0004)
- [x] Repositório grava só as colunas alteradas desde a leitura (não apaga mudanças do código legado)
- [x] Limite de 10 pedidos por endereço a cada 15 minutos (429 `TOO_MANY_PASSWORD_RESET_REQUESTS`; `trust proxy` = 1)
- [x] Grid do dashboard só salva o layout quando um widget muda de lugar
- [x] Gravação do usuário recusa conflito (pedidos simultâneos geram um e-mail; o mesmo token não é usado duas vezes)
- [x] Pedido sem endereço do cliente não é limitado (evita bloquear todos num grupo só)

### Fase 10: Typecheck e lint limpos (concluída em 2026-12-03)

- [x] ESLint 8 configurado (`.eslintrc.cjs`) com `eslint:recommended`, `@typescript-eslint/recommended` e `react-hooks/recommended` (v7, inclui as regras do React Compiler); nenhuma regra desligada
- [x] `npm run typecheck` e `npm run lint` sem erros (antes: 52 erros de tipo e 124 de lint, todos antigos)
- [x] Colunas enum e jsonb tipadas no schema (só tipos, sem migração); client usa `RouterInputs`/`RouterOutputs`
- [x] Alertas: detalhe não quebra mais, edição abre preenchida, Opsgenie no form de canais, tipo do canal travado na edição, botão Silence removido (ver pendências)
- [x] Dashboards: dados do widget validados por tipo (`widget-content.ts`), formulário de config compartilhado
- [ ] Pendências: nada encerra um silêncio de alerta (por isso o botão saiu); `createChannel`/`updateChannel` logam segredos dos canais; engine e "test" do alerta leem chaves diferentes da query; `src/infrastructure/notifications/` não é usado

## Decisões Técnicas Importantes

### 1. OpenTelemetry Protocol (OTLP)
- **HTTP** na porta 4318 (mais fácil de debugar)
- **gRPC** na porta 4317 (mais eficiente para alto volume)
- Suporte a JSON e Protobuf
- Batch processor com flush a cada 5s ou 1000 items

### 2. Particionamento PostgreSQL
- Partições diárias para spans/logs/metrics
- Job automático para criar partições futuras (pg_partman ou custom)
- Drop de partições antigas baseado em retention_days do projeto
- Queries sempre incluem filtro de tempo para partition pruning

### 3. Query Builder
- Traduz filtros visuais para SQL seguro (sem SQL injection)
- Usa prepared statements com parâmetros
- Suporta agregações: COUNT, SUM, AVG, MIN, MAX, P50, P95, P99
- Group by com limit para evitar explosão de cardinalidade

### 4. Correlação de Dados
- trace_id é o elo entre spans, logs e métricas
- Visualização unificada por request
- Click em log -> mostra span correspondente
- Click em span -> mostra logs daquele contexto

### 5. Performance
- Connection pooling com pg (pool size = CPU cores * 2)
- Batch inserts (INSERT ... VALUES (...), (...), ...)
- Materialized views para métricas agregadas (opcional)
- Cache de queries frequentes (Redis opcional)

## Como Executar (Preview)

```bash
# Desenvolvimento
docker-compose up -d postgres
pnpm install
pnpm db:migrate
pnpm dev

# Produção
docker-compose up -d

# Testar ingestão
curl -X POST http://localhost:4318/v1/traces \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <api-key>" \
  -d @sample-trace.json
```

## Configuração OpenTelemetry SDK (Exemplo Node.js)

```typescript
// Em aplicações que enviam dados para este sistema
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';

const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter({
    url: 'http://localhost:4318/v1/traces',
    headers: {
      'Authorization': 'Bearer <sua-api-key>'
    }
  }),
  // ... outras configurações
});

sdk.start();
```

### Preto da aplicação em #131415 (2026-12-09)

- [x] `globals.css`: `--background` e `--sidebar` em `210 5% 7.84%` (= `rgb(19, 20, 21)`, conferido no Chrome); `--primary-foreground`, `--success-foreground` e `--warning-foreground` também. Para manter o contraste entre camadas: `--card` 11%, `--popover` 10% (mesmo tom) e `--muted` 14%
- [x] Favicon e logos (`public/` e `src/client/assets/`): `#0a0a0a` virou `#131415`; borda das células do Heatmap também
- [ ] Ficaram de fora de propósito: os véus `bg-black/50` e `bg-black/90` de modais e tooltips (são transparência, não cor de fundo), o fundo do `CodeBlock` (`#0d1117`, tema de código) e o rodapé dos e-mails (`#0f0f10`)
- [ ] Não conferido no app logado: só o token no CSS gerado e a cor resultante

### Nome do item no hover da sidebar (2026-12-09)

- [x] Componente `Tooltip` no design system (`components/ui/tooltip.tsx`, sobre `@radix-ui/react-tooltip`, que já era dependência), no mesmo visual dos popovers: borda, sombra brutalista, texto mono
- [x] Sidebar: cada ícone mostra o nome do item à direita ao passar o mouse ou focar pelo teclado, no lugar do `title` nativo (que demorava e tinha o visual do sistema). Os dois grupos usam um `SidebarLink` só; o link ganhou `aria-label` com o nome. `TooltipProvider` com 150 ms de espera e troca imediata entre itens vizinhos
- [x] Conferido num harness com o `Sidebar` real e o CSS da aplicação no Chromium: o nome aparece ao lado do ícone e troca ao descer pela lista (Metrics → API Keys → Docs → Overview)
- [ ] Não conferido no app logado (só o componente isolado)

### Poppins como fonte da plataforma (2026-12-09)

- [x] Poppins (400, 500, 600, 700, 900) carregada do Google Fonts em `src/client/index.html`, no lugar da Space Grotesk; `font-sans` do Tailwind é Poppins, e o `body` e os títulos usam `font-sans` (os títulos continuam em caixa alta e negrito)
- [x] `font-mono` continua monoespaçado (Space Mono) e fica só em código e dado de máquina: `code`, `pre`, `kbd` e `samp` pelo CSS base, `CodeBlock`, código no Markdown e nos docs, corpo dos logs e das entradas da linha do tempo, atributos de log e de span, stack trace e breadcrumbs, busca de logs (sintaxe), regras de descarte, campos de JSON e segredos/chaves
- [x] Saiu o `font-mono` decorativo (133 usos): componentes do design system (input, textarea, select, dropdown, badge, tabela, tabs, paginação, toast, tooltip, descrições de card e dialog), busca do cabeçalho, títulos de seção dos docs e da homepage, números de métricas, serviços, erros e gráficos, horários, IDs e versões
- [x] Gráficos (Recharts, D3, canvas) não definem fonte própria e herdam a Poppins
- [x] Conferido no Chromium: título, texto, descrição de card, badge, input e célula de tabela em Poppins (`document.fonts.check` confirma a carga); `pre` em Space Mono; homepage e `/docs/instrumentation` em Poppins
- [ ] Não conferido no app logado (as telas com dados: logs, traces, métricas); só os componentes isolados e as páginas públicas
- [ ] Ficaram como estavam: e-mails (fonte do sistema, Poppins não é confiável em cliente de e-mail) e o texto dos SVGs `logo.svg` e `logo-dark.svg` (Space Grotesk, não usados no app)

### Telas de entrada em duas colunas, com o globo 3D (2026-12-09)

- [x] `AuthShell` (login, cadastro e as duas telas de reset de senha): à esquerda o logo (`SiteLogo`), o card do formulário com sombra brutalista primária e um rótulo "Tracklime / Account"; à direita, a partir de `lg`, a chamada da homepage e o globo 3D de serviços dentro da moldura técnica. No celular só a coluna do formulário aparece
- [x] O globo (`trace-globe.tsx`, `globe-geometry.ts` e o teste) e a moldura (`GlobeFrame`, extraída da homepage) passaram de `pages/landing` para `components/visualizations`, usados pela homepage e pelo `AuthShell`; o three.js continua carregando com `lazy`, depois do formulário
- [x] Referências pela busca (o Behance quase não devolveu páginas próprias, então só títulos e descrições): Neubrutalism Login Screen Design (Behance), AeroKit UI Login01 Split Screen (Webflow), login escuro da Phylum (Dribbble)
- [x] Conferido no Chromium com o servidor local: `/login` e `/register` em 1440 px (globo girando à direita) e `/login` em 375 px, sem scroll horizontal e sem erro no console
- [ ] O chunk do three.js ainda é baixado no celular (o painel só fica escondido por CSS); o loop de animação fica parado porque o canvas não aparece
- [x] Ícone do `SiteLogo` maior em relação ao nome: de 32 para 44 px, com o espaço até a palavra de 8 para 6 px (o desenho ocupa só a faixa do meio do SVG); cabe nos cabeçalhos de 64 px da homepage e da documentação

### Páginas internas: cabeçalho, KPIs, listas e cores do tema (2026-12-09)

Pedido: melhorar a UI das páginas internas, a partir de um screenshot da Overview (caixas dentro de caixas, cards de KPI com muito vazio, cores cruas). Referências pela busca (o Behance não devolveu páginas próprias, então só títulos e descrições): OpsPulse AI Monitoring Dashboard (Contra; quatro KPIs com P95), Terminal DevOps Monitoring Dashboard (escuro, com verde, âmbar e vermelho só para estado), Interactive Dashboard for CloudOps SaaS (Behance) e Bruddle Neo Brutalism UI kit (Dribbble; bordas fortes sem caixa dentro de caixa).

- [x] Regra de saúde num lugar só (`lib/service-health.ts`, com teste): `errorRateOf`, `healthOf` (até 1% bom, até 5% degradado, acima fora do ar), `rankByErrorRate` e `needsAttention`. Overview, Services, Service Map e o mapa D3 usam essa regra; antes cada tela tinha os seus limites
- [x] Primitivos novos no design system: `PageHeader` (eyebrow, h1, descrição e ações), `StatTile` (KPI com rótulo, valor grande, contexto e tom), `EmptyState`, `LinkList`/`LinkListItem`/`LinkListSkeleton` (linhas clicáveis encostadas no card, com barra de comparação) e `health-tone.ts` (classes de texto e preenchimento de cada tom)
- [x] `Card` mais denso: cabeçalho `px-5 py-4`, título `text-base` (era `text-xl`), conteúdo `p-5`
- [x] `PageHeader` em todas as páginas de lista e de configuração (Overview, Services, Service Map, Requests, Logs, Metrics, Errors, Alerts, Channels, Dashboards, Deployments, Uptime, Runbooks, End users, Status page, Settings e subpáginas, Account). Páginas de detalhe (trace, alerta, grupo de erros, dashboard, linha do tempo) mantêm o cabeçalho próprio, com voltar e estado
- [x] KPIs com `StatTile` em Overview, Alerts, Metrics e Channels
- [x] Overview redesenhada (`pages/dashboard/Home.tsx`); links para Requests com `serializeTracesFilters` (usavam `?service=`, que a tela não lê)
- [x] Services: cards com estado de saúde e "seen", tabela com o `Table` do design system e o nome do serviço como link (era `<table>` crua com `tr onClick`)
- [x] Layout em largura total (`h-full w-full`; Settings e Account perderam o `max-w-*`); padding responsivo
- [x] Sidebar em três grupos com divisória; item ativo pelo prefixo mais específico (`active-nav-item.ts`, com teste) e `aria-current`
- [x] Header: removido o segundo listener de Cmd+K (navegava para /queries junto com a busca); busca numa linha só; no celular só ícones de organização, busca e avatar, com o nome do projeto truncado; erros dos diálogos com `Notice`
- [x] Cores cruas (`red/green/yellow-500` etc.) trocadas pelos tokens `destructive`, `success` e `warning` em 27 arquivos (fora landing, docs, blocos de código e visualizações categóricas)
- [x] `prefers-reduced-motion` global em `globals.css`
- [x] Conferido no Chromium contra o servidor local, com um usuário temporário e 60 spans enviados por OTLP: Overview (com e sem dados, 1440 e 375 px), Services, Service Map, Requests, Errors, Metrics, Alerts, Channels, Settings, API Keys, Help desk, Account, Logs, Dashboards, Deployments, Uptime e Runbooks, sem erro no console e sem scroll horizontal em 375 px. Usuário, organização, projeto e spans apagados do banco de dev no fim
- [ ] `connected-apps-page.tsx` (de outra sessão) ainda tem o cabeçalho antigo e `max-w-4xl`
- [ ] Gráficos categóricos (tipos de span, níveis de log, realce de código) continuam com as cores próprias, de propósito
- [ ] Typecheck e lint não rodaram nesta tarefa (só quando pedidos); testes e build passaram


### Desempenho: sync de erros, retenção, períodos, índices e entrega do front (2026-12-09)

Diagnóstico na produção: `/api/health` e uma consulta simples respondiam no mesmo tempo (o `passron gateway` e o Postgres não eram o gargalo); o JS de 1,77 MB ia sem compressão e com `max-age=0`; spans e métricas nunca eram apagados (spans de setembro num projeto de 30 dias).

- [x] `errors.sync` não carrega mais todos os spans de erro para a memória: o banco conta as ocorrências idênticas (serviço, tipo e mensagem lidos como `errorOccurrenceOf` lê) e o sync junta os lotes por fingerprint em tempo linear (antes copiava a lista a cada ocorrência). O mesmo padrão saiu da lista de grupos
- [x] Retenção do projeto vale para logs, spans e métricas (`ApplyDataRetention` no módulo identity, no lugar da retenção só de logs), apagando em lotes de 5000 por projeto pelo índice (projeto, tempo). A primeira execução na produção (03:30 UTC) vai apagar tudo que passou da retenção
- [x] Resumos de serviços e endpoints (`traces.services`, `slowestEndpoints`, `errorEndpoints`) leem por padrão as últimas 24 horas; a Home e a tela de serviços dizem isso. O filtro por serviço da lista de traces respeita o período pedido
- [x] Índices `metrics_project_time_idx` e `spans_project_root_time_idx` (parcial, só spans raiz), migração `0012`
- [x] Respostas comprimidas (exceto `text/event-stream`, do MCP), assets com hash em cache por um ano, `index.html` com `no-cache`, asset ausente responde 404; cada página do client baixa ao ser aberta (entrada de 1,77 MB para 533 KB, 169 KB com gzip) e a aba recarrega uma vez quando um deploy remove o pedaço que ela pedia
- [x] O agregador de dependências acha os projetos na tabela `projects` em vez de agrupar todos os spans a cada 10 minutos
- [x] Conferido com o build local em modo produção: cabeçalhos por curl e, no Chrome via Playwright, Home, Erros (sync criando o grupo pela mensagem da exceção), Serviços e Traces sem erro no console; usuário, organização e projeto de teste apagados
- [ ] A migração `0012` cria os índices sem `CONCURRENTLY` (o drizzle-kit migra em transação): o boot do deploy fica parado até terminar, como na `0007`
- [ ] A Home de um projeto sem tráfego nas últimas 24 horas mostra o "Get started", mesmo que ele tenha dados mais antigos
- [ ] Ficaram sem índice de texto (`pg_trgm`) as buscas `like '%texto%'` no nome do span (lista de traces) e no corpo do log; `traces.stats` responde erro em qualquer período (bug à parte, visto pelo MCP)
- [ ] `uptime_checks`, `alert_checks` e `session_recording_chunks` também não têm retenção

### Tipo do span (`kind`) gravado deslocado (2026-12-09)

Visto no dashboard da Matilde: `kind = SERVER` trazia spans de use case e as requisições HTTP vinham como CLIENT. O receptor OTLP (`getSpanKind` em `otlp/http/traces.ts`) indexava a lista a partir de INTERNAL = 0; no OTLP o 0 é `SPAN_KIND_UNSPECIFIED` e INTERNAL = 1. O `SpanKind.create(number)` do domínio tinha o mesmo erro.

- [x] `spanKindOfOtlp` (domínio do módulo `tracing`, `span-kind.ts`) lê os números do OTLP (1 a 5; 0, ausente ou desconhecido vira INTERNAL); a ingestão usa ele e o `SpanKind.create(number)` legado delega a ele. Testes em `span-kind.test.ts`
- [x] Migração `0013` devolve os spans guardados ao tipo real (SERVER→INTERNAL, CLIENT→SERVER, PRODUCER→CLIENT, CONSUMER→PRODUCER). Conferida num Postgres local descartável com uma linha de cada número OTLP
- [ ] INTERNAL guardado fica INTERNAL: mistura os CONSUMER antigos (5 caía no padrão) com os sem tipo. Some com a retenção de 30 dias
- [ ] Spans gravados pela versão antiga depois da migração, durante a troca de containers do deploy, ficam deslocados
- [x] Publicado na v1.3.2; o deploy da produção sai do push da `master`, conferir o `kind` agrupado num widget depois que subir

### Assistente do projeto: tela de perguntas sobre o projeto (2026-12-09)

Pedido: uma tela de assistant por projeto, para fazer perguntas sobre o projeto. Vocabulário em `docs/glossary.md`, seção "Assistente" (assistente do projeto, conversa do projeto, consulta do assistente).

- [x] Domínio: `ProjectConversation` (termina numa pergunta de até 2.000 caracteres; lê só as 20 mensagens mais recentes, começando numa pergunta; respostas antigas cortadas em 4.000 caracteres), erro `ASSISTANT_QUESTION_INVALID`; `projectAssistantPrompt` (projeto, hora atual, regras: só fatos das consultas, citar ids, responder no idioma da pergunta) e `toolResultMessage` (resultado entre `<telemetry>`, cortado em 12.000 caracteres)
- [x] Caso de uso `AskProjectAssistant`: o modelo chama as consultas do projeto em até 6 rodadas (até 8 por rodada) e depois responde sem ferramentas; devolve o texto e as consultas feitas. `LanguageModel.converse` com `tools`/`tool_calls` na Azure (API v1 de chat completions)
- [x] As consultas são as queries de projeto do app router, as mesmas do servidor MCP (`PlatformOperations.projectQueries`/`runInProject`), rodadas no contexto da própria requisição: como o membro, no projeto dele. 44 consultas; ficam de fora as do assistente, `helpdesk.integration` e `alerts.listChannels` (segredos) e `browser.recording` (grande demais)
- [x] Procedure `assistant.ask` (também oferecida pelo MCP) e tela `/assistant` (item "Assistant" na sidebar): perguntas sugeridas, conversa com Markdown (tabelas e blocos de código passaram a ter estilo no `Markdown`), "Consulted", Enter envia, "New conversation". A conversa fica no navegador por projeto (session storage); a resposta entra mesmo se o membro sair da tela; no erro a pergunta volta para a caixa
- [x] Conferido no build servido localmente com a Azure de development: perguntas em português com resposta em tabela e ids de traces reais dos spans enviados por OTLP, pergunta de seguimento usando a conversa, pergunta vazia com 400; no Chrome, a tela vazia, o "Reading the project…", duas perguntas, a conversa mantida ao sair e voltar, "New conversation" e o layout em 390 px. Usuário, organização, projeto e spans de teste apagados
- [ ] Produção ainda sem `AZURE_OPENAI_*`: lá a tela mostra que o assistente não está configurado
- [ ] Cada pergunta pode chamar o modelo até 7 vezes (cerca de 4 a 10 s com poucas consultas); sem limite de perguntas por membro nem registro de custo
- [ ] A conversa não fica no servidor: some ao fechar a aba e não é compartilhável
- [ ] Sem página nos docs (`/docs/features`) nem print da tela

### Telemetria no ClickHouse (2026-12-09)

Pedido: "ta muito lento tudo ainda" e depois "direto no clickhouse". O Postgres da produção tinha 15 GB com config de fábrica (metrics 8,2 GB a ~1,6 KB por ponto, spans 4,7 GB + 1,5 GB de índices) e apagar um projeto de 1,1 mi de spans levava ~3 min. Spans, logs e métricas passam para o ClickHouse; o Postgres fica com os metadados (projetos, grupos de erro, alertas, dashboards etc.).

- [x] ClickHouse 26.8 LTS no Dokploy, dev e produção, com configuração de pouca memória (75% do limite, caches pequenos, pools em 4, sem tabelas `system.*_log`; por consulta 2 threads e 384 MB com spill em disco). Acesso pelo Passron (`CLICKHOUSE_URL`, `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD` com binding Basic), já no cofre de production
- [x] Kernel: SQL tipado (`clickhouse-sql.ts`, todo valor vai como parâmetro), `TelemetryDatabase`, migrações próprias aplicadas no boot (`telemetry-schema.ts`: spans em ReplacingMergeTree, logs e metrics em MergeTree, partição mensal, ordem por projeto e tempo), atributos guardados em JSON e achatados em `attribute_values` para filtro
- [x] Ingestão OTLP de spans, logs e métricas grava no ClickHouse
- [x] Leituras migradas: busca de logs, mapa de serviços e logs do span, ocorrências de erro, deploys (requisições), widgets dos dashboards, consultas dos alertas e da série dos widgets, suporte (linha do tempo, busca, último span do grupo de erro), retenção (um DELETE leve por projeto e tipo, sem lotes), estatísticas/purga/exclusão de projeto e os routers legados de traces, logs, métricas e do query builder (que agora roda como consulta de alerta)
- [x] Removido o job de agregação de dependências (gravava `service_dependencies`, que ninguém lia, com self-join de spans no Postgres)
- [x] Script de corte `dist/copy-telemetry.cjs [dias]` (no build): copia os últimos N dias (30 por padrão) do Postgres para o ClickHouse mantendo os ids; rodar de novo substitui a cópia anterior sem dobrar linha. Conferido no dev (886 spans e 116 métricas, duas vezes)
- [x] Conferido no build servido localmente contra o dev: OTLP de spans, logs e métricas; `traces.list/get/services`, `logs.list`, `logs.search`, `metrics.list`, `queries.execute`, `support.timeline/search`, `errors.list`, `projects.getStorageStats` e `projects.purgeData`. Usuário de teste apagado
- [x] Corte na produção: v1.4.0 publicada (boot criou as tabelas no ClickHouse, ingestão gravando lá); a cópia parou no gateway do Passron (corpo acima de 10 MB) e a v1.4.1 passou a inserir em partes de até 4 MB. Cópia de 30 dias rodada no container: 784.072 spans, 113.313 logs e 1.605.525 pontos de métrica, iguais às contagens do Postgres na mesma janela. O último span gravado no Postgres (14:04:21) é anterior à subida da versão nova
- [x] Migração Drizzle que apaga `spans`, `logs` e `metrics` do Postgres (e libera o espaço): `0014_drop_telemetry_tables`, na 1.4.2; o script de cópia saiu junto
- [ ] Diferenças de comportamento: regex da busca de logs é RE2 (sem lookahead/backreference); filtros por atributo leem `attribute_values`, em que o atributo do evento esconde o do recurso com a mesma chave; percentis dos resumos de serviços/endpoints são aproximados (`quantile`), os dos alertas exatos
- [ ] O receptor OTLP de traces ainda loga todos os headers da requisição, inclusive a chave de API
