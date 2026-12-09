import React, { type ComponentType, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v6';
import { trpc, createTRPCClient } from './lib/trpc';
import { Layout } from './components/layout/Layout';
import { DocsLayout } from './pages/docs/docs-layout';
import { PageLoading } from './components/ui/page-loading';
import { OAUTH_AUTHORIZE_PATH } from '../shared/mcp-paths';
import { useAuthStore } from './stores/authStore';
import { useProjectStore } from './stores/projectStore';
import {
  ACCOUNT_PATH,
  API_KEYS_PATH,
  CONNECTED_APPS_PATH,
  BROWSER_SDK_PATH,
  DEPLOYMENTS_PATH,
  DOCS_PATH,
  END_USERS_PATH,
  ERROR_GROUP_PATH,
  FEATURE_DOC_PATH,
  FEATURE_DOCS_PATH,
  HELPDESK_SETTINGS_PATH,
  INSTRUMENTATION_DOCS_PATH,
  QUERIES_DOCS_PATH,
  MCP_DOCS_PATH,
  LANDING_PATH,
  OVERVIEW_PATH,
  PUBLIC_STATUS_PATH,
  RUNBOOKS_PATH,
  STATUS_PAGE_SETTINGS_PATH,
  UPTIME_PATH,
  ASSISTANT_PATH,
} from './lib/app-paths';
import { PASSWORD_RESET_COMPLETION_PATH, PASSWORD_RESET_REQUEST_PATH } from '../shared/password-reset-link';

/** A page whose code downloads the first time it is opened, so the first screen loads only what it shows. */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const LoginPage = page(() => import('./pages/auth/Login'), 'LoginPage');
const RegisterPage = page(() => import('./pages/auth/Register'), 'RegisterPage');
const PasswordResetRequestPage = page(() => import('./pages/auth/password-reset-request-page'), 'PasswordResetRequestPage');
const PasswordResetCompletionPage = page(() => import('./pages/auth/password-reset-completion-page'), 'PasswordResetCompletionPage');
const HomePage = page(() => import('./pages/dashboard/Home'), 'HomePage');
const TracesPage = page(() => import('./pages/traces/TracesPage'), 'TracesPage');
const TraceDetailPage = page(() => import('./pages/traces/TraceDetailPage'), 'TraceDetailPage');
const LogsPage = page(() => import('./pages/logs/LogsPage'), 'LogsPage');
const ServicesPage = page(() => import('./pages/services/ServicesPage'), 'ServicesPage');
const ServiceMapPage = page(() => import('./pages/services/ServiceMapPage'), 'ServiceMapPage');
const ErrorsPage = page(() => import('./pages/errors/errors-page'), 'ErrorsPage');
const QueryBuilderPage = page(() => import('./pages/queries/QueryBuilderPage'), 'QueryBuilderPage');
const MetricsPage = page(() => import('./pages/metrics/MetricsPage'), 'MetricsPage');
const SettingsPage = page(() => import('./pages/settings/SettingsPage'), 'SettingsPage');
const ApiKeysPage = page(() => import('./pages/settings/ApiKeysPage'), 'ApiKeysPage');
const TeamMembersPage = page(() => import('./pages/settings/TeamMembersPage'), 'TeamMembersPage');
const DataRetentionPage = page(() => import('./pages/settings/DataRetentionPage'), 'DataRetentionPage');
const SecurityPage = page(() => import('./pages/settings/SecurityPage'), 'SecurityPage');
const AlertsPage = page(() => import('./pages/alerts/AlertsPage'), 'AlertsPage');
const AlertPage = page(() => import('./pages/alerts/alert-page'), 'AlertPage');
const ChannelsPage = page(() => import('./pages/alerts/ChannelsPage'), 'ChannelsPage');
const DashboardsPage = page(() => import('./pages/dashboards/DashboardsPage'), 'DashboardsPage');
const DashboardViewPage = page(() => import('./pages/dashboards/DashboardViewPage'), 'DashboardViewPage');
const DashboardEditPage = page(() => import('./pages/dashboards/DashboardEditPage'), 'DashboardEditPage');
const InstrumentationPage = page(() => import('./pages/docs/instrumentation-page'), 'InstrumentationPage');
const EndUsersPage = page(() => import('./pages/support/end-users-page'), 'EndUsersPage');
const EndUserPage = page(() => import('./pages/support/end-user-page'), 'EndUserPage');
const BrowserSessionPage = page(() => import('./pages/support/browser-session-page'), 'BrowserSessionPage');
const DeploymentsPage = page(() => import('./pages/deployments/deployments-page'), 'DeploymentsPage');
const BrowserSdkPage = page(() => import('./pages/docs/browser-sdk-page'), 'BrowserSdkPage');
const FeaturesPage = page(() => import('./pages/docs/features-page'), 'FeaturesPage');
const FeatureDocPage = page(() => import('./pages/docs/feature-doc-page'), 'FeatureDocPage');
const QueriesPage = page(() => import('./pages/docs/queries-page'), 'QueriesPage');
const McpPage = page(() => import('./pages/docs/mcp-page'), 'McpPage');
const UptimePage = page(() => import('./pages/uptime/uptime-page'), 'UptimePage');
const StatusPageSettingsPage = page(() => import('./pages/status-pages/status-page-settings-page'), 'StatusPageSettingsPage');
const PublicStatusPage = page(() => import('./pages/status-pages/public-status-page'), 'PublicStatusPage');
const RunbooksPage = page(() => import('./pages/runbooks/runbooks-page'), 'RunbooksPage');
const AssistantPage = page(() => import('./pages/assistant/assistant-page'), 'AssistantPage');
const ErrorGroupPage = page(() => import('./pages/support/error-group-page'), 'ErrorGroupPage');
const HelpdeskSettingsPage = page(() => import('./pages/settings/helpdesk-settings-page'), 'HelpdeskSettingsPage');
const AccountPage = page(() => import('./pages/account/account-page'), 'AccountPage');
const OAuthConsentPage = page(() => import('./pages/oauth/oauth-consent-page'), 'OAuthConsentPage');
const ConnectedAppsPage = page(() => import('./pages/settings/connected-apps-page'), 'ConnectedAppsPage');
const LandingPage = page(() => import('./pages/landing/landing-page'), 'LandingPage');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
    },
  },
});

// Getter function for current project ID - read from store state directly
const getProjectId = () => useProjectStore.getState().currentProject?.id ?? null;
const trpcClient = createTRPCClient(getProjectId);

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token } = useAuthStore();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { token } = useAuthStore();

  if (token) {
    return <Navigate to={OVERVIEW_PATH} replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <NuqsAdapter>
          {/* The layouts hold their own boundary, so a page that downloads keeps the sidebar on screen. */}
          <Suspense fallback={<PageLoading />}>
          <Routes>
            {/* Open to everyone: a signed-in user sees it too, with a way back to the app. */}
            <Route path={LANDING_PATH} element={<LandingPage />} />
            <Route path={PUBLIC_STATUS_PATH} element={<PublicStatusPage />} />
            <Route path={OAUTH_AUTHORIZE_PATH} element={<OAuthConsentPage />} />
            <Route element={<DocsLayout />}>
              <Route path={DOCS_PATH} element={<Navigate to={FEATURE_DOCS_PATH} replace />} />
              <Route path={FEATURE_DOCS_PATH} element={<FeaturesPage />} />
              <Route path={FEATURE_DOC_PATH} element={<FeatureDocPage />} />
              <Route path={INSTRUMENTATION_DOCS_PATH} element={<InstrumentationPage />} />
              <Route path={QUERIES_DOCS_PATH} element={<QueriesPage />} />
              <Route path={MCP_DOCS_PATH} element={<McpPage />} />
              <Route path={BROWSER_SDK_PATH} element={<BrowserSdkPage />} />
            </Route>
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <LoginPage />
                </PublicRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicRoute>
                  <RegisterPage />
                </PublicRoute>
              }
            />
            {/* Open to signed-in users too: the link of the email must work in a browser that still has a session. */}
            <Route path={PASSWORD_RESET_REQUEST_PATH} element={<PasswordResetRequestPage />} />
            <Route path={PASSWORD_RESET_COMPLETION_PATH} element={<PasswordResetCompletionPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path={OVERVIEW_PATH} element={<HomePage />} />
              <Route path={ASSISTANT_PATH} element={<AssistantPage />} />
              <Route path="/traces" element={<TracesPage />} />
              <Route path="/traces/:traceId" element={<TraceDetailPage />} />
              <Route path="/logs" element={<LogsPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/services/map" element={<ServiceMapPage />} />
              <Route path="/errors" element={<ErrorsPage />} />
              <Route path="/queries" element={<QueryBuilderPage />} />
              <Route path="/metrics" element={<MetricsPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/alerts/channels" element={<ChannelsPage />} />
              <Route path="/alerts/new" element={<AlertPage />} />
              <Route path="/alerts/:alertId" element={<AlertPage />} />
              <Route path="/dashboards" element={<DashboardsPage />} />
              <Route path="/dashboards/:id" element={<DashboardViewPage />} />
              <Route path="/dashboards/:id/edit" element={<DashboardEditPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path={API_KEYS_PATH} element={<ApiKeysPage />} />
              <Route path="/settings/team" element={<TeamMembersPage />} />
              <Route path="/settings/retention" element={<DataRetentionPage />} />
              <Route path="/settings/security" element={<SecurityPage />} />
              <Route path={END_USERS_PATH} element={<EndUsersPage />} />
              <Route path={`${END_USERS_PATH}/:identifier`} element={<EndUserPage />} />
              <Route path="/sessions/:sessionId" element={<BrowserSessionPage />} />
              <Route path={DEPLOYMENTS_PATH} element={<DeploymentsPage />} />
              <Route path={UPTIME_PATH} element={<UptimePage />} />
              <Route path={STATUS_PAGE_SETTINGS_PATH} element={<StatusPageSettingsPage />} />
              <Route path={RUNBOOKS_PATH} element={<RunbooksPage />} />
              <Route path={ERROR_GROUP_PATH} element={<ErrorGroupPage />} />
              <Route path={HELPDESK_SETTINGS_PATH} element={<HelpdeskSettingsPage />} />
              <Route path={CONNECTED_APPS_PATH} element={<ConnectedAppsPage />} />
              <Route path={ACCOUNT_PATH} element={<AccountPage />} />
            </Route>
          </Routes>
          </Suspense>
          </NuqsAdapter>
        </BrowserRouter>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
