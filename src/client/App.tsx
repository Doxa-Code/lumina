import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v6';
import { trpc, createTRPCClient } from './lib/trpc';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/auth/Login';
import { RegisterPage } from './pages/auth/Register';
import { PasswordResetRequestPage } from './pages/auth/password-reset-request-page';
import { PasswordResetCompletionPage } from './pages/auth/password-reset-completion-page';
import { HomePage } from './pages/dashboard/Home';
import { TracesPage } from './pages/traces/TracesPage';
import { TraceDetailPage } from './pages/traces/TraceDetailPage';
import { LogsPage } from './pages/logs/LogsPage';
import { ServicesPage } from './pages/services/ServicesPage';
import { ServiceMapPage } from './pages/services/ServiceMapPage';
import { ErrorsPage } from './pages/errors/errors-page';
import { QueryBuilderPage } from './pages/queries/QueryBuilderPage';
import { MetricsPage } from './pages/metrics/MetricsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { ApiKeysPage } from './pages/settings/ApiKeysPage';
import { TeamMembersPage } from './pages/settings/TeamMembersPage';
import { DataRetentionPage } from './pages/settings/DataRetentionPage';
import { SecurityPage } from './pages/settings/SecurityPage';
import { AlertsPage } from './pages/alerts/AlertsPage';
import { AlertPage } from './pages/alerts/alert-page';
import { ChannelsPage } from './pages/alerts/ChannelsPage';
import { DashboardsPage } from './pages/dashboards/DashboardsPage';
import { DashboardViewPage } from './pages/dashboards/DashboardViewPage';
import { DashboardEditPage } from './pages/dashboards/DashboardEditPage';
import { InstrumentationPage } from './pages/docs/instrumentation-page';
import { EndUsersPage } from './pages/support/end-users-page';
import { EndUserPage } from './pages/support/end-user-page';
import { BrowserSessionPage } from './pages/support/browser-session-page';
import { DeploymentsPage } from './pages/deployments/deployments-page';
import { BrowserSdkPage } from './pages/docs/browser-sdk-page';
import { DocsLayout } from './pages/docs/docs-layout';
import { FeaturesPage } from './pages/docs/features-page';
import { FeatureDocPage } from './pages/docs/feature-doc-page';
import { QueriesPage } from './pages/docs/queries-page';
import { McpPage } from './pages/docs/mcp-page';
import { UptimePage } from './pages/uptime/uptime-page';
import { StatusPageSettingsPage } from './pages/status-pages/status-page-settings-page';
import { PublicStatusPage } from './pages/status-pages/public-status-page';
import { RunbooksPage } from './pages/runbooks/runbooks-page';
import { ErrorGroupPage } from './pages/support/error-group-page';
import { HelpdeskSettingsPage } from './pages/settings/helpdesk-settings-page';
import { AccountPage } from './pages/account/account-page';
import { OAuthConsentPage } from './pages/oauth/oauth-consent-page';
import { ConnectedAppsPage } from './pages/settings/connected-apps-page';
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
} from './lib/app-paths';
import { LandingPage } from './pages/landing/landing-page';
import { PASSWORD_RESET_COMPLETION_PATH, PASSWORD_RESET_REQUEST_PATH } from '../shared/password-reset-link';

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
          </NuqsAdapter>
        </BrowserRouter>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
