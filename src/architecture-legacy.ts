/**
 * Legacy baseline of the architecture rules: everything that already broke them on 2026-12-03, when the
 * rules were adopted. It only shrinks: once a violation is fixed, its entry must leave this file (the
 * architecture test fails on stale entries). New code never gets an entry here.
 */
export const LEGACY = {
  /** Folders at the first level of src/ that are still outside src/{shared, server, client}. */
  structure: ['unexpected src/domain', 'unexpected src/infrastructure', 'unexpected src/interface'],

  /** Domain files that import packages. */
  impureDomainImports: ['src/server/modules/identity/domain/api-key.ts -> nanoid'],

  /** Files that reach the database outside infra/db. */
  databaseAccessOutsideInfraDb: [
    'src/server/modules/identity/infra/drivers/http/auth-middleware.ts -> drizzle-orm',
    'src/server/modules/identity/infra/drivers/trpc/auth-router.ts -> drizzle-orm',
    'src/server/modules/identity/infra/drivers/trpc/create-context.ts -> drizzle-orm',
    'src/server/modules/identity/infra/drivers/trpc/organizations-router.ts -> drizzle-orm',
    'src/server/modules/identity/infra/drivers/trpc/projects-router.ts -> drizzle-orm',
  ],

  /** Number of `throw` statements per file (errors should be returned as Either). */
  throwsPerFile: {
    'src/server/kernel/infra/drivers/trpc/trpc.ts': 2,
    'src/server/modules/identity/domain/api-key.ts': 1,
    'src/server/modules/identity/domain/email.ts': 1,
    'src/server/modules/identity/domain/organization.ts': 1,
    'src/server/modules/identity/domain/project.ts': 2,
    'src/server/modules/identity/domain/role.ts': 1,
    'src/server/modules/identity/domain/user.ts': 1,
    'src/server/modules/identity/infra/drivers/trpc/auth-router.ts': 3,
    'src/server/modules/identity/infra/drivers/trpc/organizations-router.ts': 11,
    'src/server/modules/identity/infra/drivers/trpc/projects-router.ts': 30,
  } as Readonly<Record<string, number>>,

  /** Files that are not named in kebab-case (paths relative to src/). */
  nonKebabCasePaths: [
    'client/App.tsx',
    'client/components/alerts/AlertCard.tsx',
    'client/components/alerts/AlertStatusBadge.tsx',
    'client/components/alerts/CreateAlertDialog.tsx',
    'client/components/dashboards/DashboardGrid.tsx',
    'client/components/dashboards/WidgetConfigDialog.tsx',
    'client/components/dashboards/WidgetContainer.tsx',
    'client/components/dashboards/WidgetPicker.tsx',
    'client/components/dashboards/widgets/AlertListWidget.tsx',
    'client/components/dashboards/widgets/LogStreamWidget.tsx',
    'client/components/dashboards/widgets/MarkdownWidget.tsx',
    'client/components/dashboards/widgets/MetricStatWidget.tsx',
    'client/components/dashboards/widgets/MetricTimeseriesWidget.tsx',
    'client/components/dashboards/widgets/TraceListWidget.tsx',
    'client/components/layout/Header.tsx',
    'client/components/layout/Layout.tsx',
    'client/components/layout/Sidebar.tsx',
    'client/components/traces/SpanDetail.tsx',
    'client/components/traces/TraceTree.tsx',
    'client/components/traces/TraceWaterfall.tsx',
    'client/components/traces/TracesFilters.tsx',
    'client/components/visualizations/ComparisonChart.tsx',
    'client/components/visualizations/FlameGraph.tsx',
    'client/components/visualizations/Heatmap.tsx',
    'client/components/visualizations/INTEGRATION.md',
    'client/components/visualizations/QUICK_REFERENCE.md',
    'client/components/visualizations/README.md',
    'client/components/visualizations/ServiceMap.tsx',
    'client/hooks/useLogsFilters.ts',
    'client/hooks/useToast.ts',
    'client/hooks/useTracesFilters.ts',
    'client/pages/VisualizationDemo.tsx',
    'client/pages/alerts/AlertDetailPage.tsx',
    'client/pages/alerts/AlertsPage.tsx',
    'client/pages/alerts/ChannelsPage.tsx',
    'client/pages/auth/Login.tsx',
    'client/pages/auth/Register.tsx',
    'client/pages/dashboard/Home.tsx',
    'client/pages/dashboards/DashboardEditPage.tsx',
    'client/pages/dashboards/DashboardViewPage.tsx',
    'client/pages/dashboards/DashboardsPage.tsx',
    'client/pages/docs/InstrumentationExamplesPage.tsx',
    'client/pages/errors/ErrorsPage.tsx',
    'client/pages/logs/LogsPage.tsx',
    'client/pages/metrics/MetricsPage.tsx',
    'client/pages/queries/QueryBuilderPage.tsx',
    'client/pages/services/ServiceMapPage.tsx',
    'client/pages/services/ServicesPage.tsx',
    'client/pages/settings/ApiKeysPage.tsx',
    'client/pages/settings/DataRetentionPage.tsx',
    'client/pages/settings/SecurityPage.tsx',
    'client/pages/settings/SettingsPage.tsx',
    'client/pages/settings/TeamMembersPage.tsx',
    'client/pages/traces/TraceDetailPage.tsx',
    'client/pages/traces/TracesPage.tsx',
    'client/stores/authStore.ts',
    'client/stores/projectStore.ts',
  ],
} as const;
