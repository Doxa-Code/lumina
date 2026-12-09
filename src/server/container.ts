import { randomUUID } from 'node:crypto';
import { Resend } from 'resend';
import type { Database } from './kernel/infra/db/client.js';
import type { TelemetryDatabase } from './kernel/infra/db/telemetry-database.js';
import type { Env } from './kernel/infra/drivers/env/env.js';
import type { AlertNotifier } from './modules/alerts/application/usecases/alert-notifier.js';
import type { AlertQueryRunner } from './modules/alerts/application/usecases/alert-query-runner.js';
import type { AlertRepository } from './modules/alerts/application/usecases/alert-repository.js';
import { CheckAlert } from './modules/alerts/application/usecases/check-alert.js';
import { GetAlert } from './modules/alerts/application/usecases/get-alert.js';
import type { NotificationChannels } from './modules/alerts/application/usecases/notification-channels.js';
import { RunAlertChecks } from './modules/alerts/application/usecases/run-alert-checks.js';
import { SaveAlert } from './modules/alerts/application/usecases/save-alert.js';
import { ClickHouseAlertQueryRunner } from './modules/alerts/infra/db/clickhouse-alert-query-runner.js';
import { DrizzleAlertRepository } from './modules/alerts/infra/db/drizzle-alert-repository.js';
import { DrizzleNotificationChannels } from './modules/alerts/infra/db/drizzle-notification-channels.js';
import type { DashboardRepository } from './modules/dashboards/application/usecases/dashboard-repository.js';
import { EditWidgets } from './modules/dashboards/application/usecases/edit-widgets.js';
import { ManageDashboards } from './modules/dashboards/application/usecases/manage-dashboards.js';
import { ReadWidgetData } from './modules/dashboards/application/usecases/read-widget-data.js';
import type { WidgetTelemetry } from './modules/dashboards/application/usecases/widget-telemetry.js';
import { DrizzleDashboardRepository } from './modules/dashboards/infra/db/drizzle-dashboard-repository.js';
import { ClickHouseWidgetTelemetry } from './modules/dashboards/infra/db/clickhouse-widget-telemetry.js';
import { AlertQuerySeries } from './modules/dashboards/infra/drivers/alerts/alert-query-series.js';
import { ChannelAlertNotifier } from './modules/alerts/infra/drivers/notifications/channel-alert-notifier.js';
import { sendNotification } from '../infrastructure/jobs/notification-sender.js';
import type { Clock as SupportClock } from './kernel/application/usecases/clock.js';
import { SystemClock as SystemSupportClock } from './kernel/infra/drivers/clock/system-clock.js';
import type { SupportCenterEnv } from './kernel/infra/drivers/env/support-center-env.js';
import { GetTimeline } from './modules/support/application/usecases/get-timeline.js';
import { ListEndUsers } from './modules/support/application/usecases/list-end-users.js';
import { SearchEverything } from './modules/support/application/usecases/search-everything.js';
import { ClickHouseSearchIndex } from './modules/support/infra/db/clickhouse-search-index.js';
import { ClickHouseSupportTelemetry } from './modules/support/infra/db/clickhouse-support-telemetry.js';
import { RandomIdGenerator } from './kernel/infra/drivers/id/random-id-generator.js';
import { DrizzleApiKeyCredentials } from './modules/identity/infra/db/drizzle-api-key-credentials.js';
import { DetectDeployments } from './modules/deployments/application/usecases/detect-deployments.js';
import { ListDeployments } from './modules/deployments/application/usecases/list-deployments.js';
import { ReportDeployment } from './modules/deployments/application/usecases/report-deployment.js';
import { DrizzleDeploymentRepository } from './modules/deployments/infra/db/drizzle-deployment-repository.js';
import { ClickHouseDeploymentTelemetry } from './modules/deployments/infra/db/clickhouse-deployment-telemetry.js';
import type { FileStorage } from './kernel/application/usecases/file-storage.js';
import { S3FileStorage } from './kernel/infra/drivers/storage/s3-file-storage.js';
import { UnavailableFileStorage } from './kernel/infra/drivers/storage/unavailable-file-storage.js';
import { GetSessionRecording } from './modules/browser/application/usecases/get-session-recording.js';
import { ListSourceMaps } from './modules/browser/application/usecases/list-source-maps.js';
import { StoreRecordingChunk } from './modules/browser/application/usecases/store-recording-chunk.js';
import { SymbolicateStack } from './modules/browser/application/usecases/symbolicate-stack.js';
import { UploadSourceMap } from './modules/browser/application/usecases/upload-source-map.js';
import { DrizzleRecordingChunkRepository, DrizzleSourceMapRepository } from './modules/browser/infra/db/drizzle-browser-repositories.js';
import { SourceMapJsReader } from './modules/browser/infra/drivers/source-map/source-map-js-reader.js';
import { ListUptimeChecks, ListUptimeMonitors } from './modules/uptime/application/usecases/list-uptime-monitors.js';
import { RunDueUptimeChecks } from './modules/uptime/application/usecases/run-due-uptime-checks.js';
import { DeleteUptimeMonitor, SaveUptimeMonitor } from './modules/uptime/application/usecases/save-uptime-monitor.js';
import { DrizzleUptimeCheckLog, DrizzleUptimeMonitorRepository } from './modules/uptime/infra/db/drizzle-uptime-repositories.js';
import { FetchHttpProbe } from './modules/uptime/infra/drivers/http/fetch-http-probe.js';
import { ChannelUptimeNotifier } from './modules/uptime/infra/drivers/notifications/channel-uptime-notifier.js';
import {
  GetPublicStatus,
  GetStatusPage,
  ListStatusIncidents,
  OpenStatusIncident,
  PostStatusIncidentUpdate,
  SaveStatusPage,
} from './modules/status-pages/application/usecases/manage-status-page.js';
import { DrizzleStatusIncidentRepository, DrizzleStatusPageRepository } from './modules/status-pages/infra/db/drizzle-status-page-repositories.js';
import { UptimeStatusComponents } from './modules/status-pages/infra/drivers/uptime/uptime-status-components.js';
import { DeleteRunbook, ListRunbooks, PinRunbook, RunbooksForErrorGroup, SaveRunbook } from './modules/runbooks/application/usecases/manage-runbooks.js';
import { DrizzleRunbookErrorGroups, DrizzleRunbookRepository } from './modules/runbooks/infra/db/drizzle-runbook-repositories.js';
import { GetErrorGroupBrief } from './modules/support/application/usecases/get-error-group-brief.js';
import { ClickHouseErrorGroupBriefs } from './modules/support/infra/db/clickhouse-error-group-briefs.js';
import {
  GetHelpdeskIntegration,
  LinkHelpdeskTicket,
  ListHelpdeskTickets,
  SaveHelpdeskIntegration,
  SendErrorGroupToHelpdesk,
} from './modules/helpdesk/application/usecases/manage-helpdesk.js';
import { DrizzleHelpdeskIntegrationRepository, DrizzleHelpdeskTicketRepository } from './modules/helpdesk/infra/db/drizzle-helpdesk-repositories.js';
import { RandomSigningSecrets } from './modules/helpdesk/infra/drivers/secrets/random-signing-secrets.js';
import { SupportHelpdeskErrorGroups } from './modules/helpdesk/infra/drivers/support/support-helpdesk-error-groups.js';
import { SignedHelpdeskWebhook } from './modules/helpdesk/infra/drivers/webhook/signed-helpdesk-webhook.js';
import { ExplainErrorGroup, GetAssistantStatus, SummarizeTimeline } from './modules/assistant/application/usecases/ask-assistant.js';
import { AskProjectAssistant } from './modules/assistant/application/usecases/ask-project-assistant.js';
import { AzureLanguageModel, UnavailableLanguageModel } from './modules/assistant/infra/drivers/language-model/azure-language-model.js';
import { ModuleAssistantSources } from './modules/assistant/infra/drivers/support/module-assistant-sources.js';
import { AssignErrorGroups } from './modules/errors/application/usecases/assign-error-groups.js';
import { ChangeErrorGroupsStatus } from './modules/errors/application/usecases/change-error-groups-status.js';
import type { ErrorFingerprints } from './modules/errors/application/usecases/error-fingerprints.js';
import type { ErrorGroupRepository } from './modules/errors/application/usecases/error-group-repository.js';
import type { ErrorOccurrences } from './modules/errors/application/usecases/error-occurrences.js';
import { GetErrorsOverview } from './modules/errors/application/usecases/get-errors-overview.js';
import type { IdGenerator } from './modules/errors/application/usecases/id-generator.js';
import { ListErrorGroups } from './modules/errors/application/usecases/list-error-groups.js';
import { MergeErrorGroups } from './modules/errors/application/usecases/merge-error-groups.js';
import type { OrganizationMembers } from './modules/errors/application/usecases/organization-members.js';
import { SyncErrorGroups } from './modules/errors/application/usecases/sync-error-groups.js';
import { DrizzleErrorGroupRepository } from './modules/errors/infra/db/drizzle-error-group-repository.js';
import { ClickHouseErrorOccurrences } from './modules/errors/infra/db/clickhouse-error-occurrences.js';
import { DrizzleOrganizationMembers } from './modules/errors/infra/db/drizzle-organization-members.js';
import { Sha256ErrorFingerprints } from './modules/errors/infra/drivers/hash/sha256-error-fingerprints.js';
import type { Clock } from './modules/identity/application/usecases/clock.js';
import { ChangePassword } from './modules/identity/application/usecases/change-password.js';
import { CompletePasswordReset } from './modules/identity/application/usecases/complete-password-reset.js';
import type { PasswordHasher } from './modules/identity/application/usecases/password-hasher.js';
import type { PasswordResetMailer } from './modules/identity/application/usecases/password-reset-mailer.js';
import type { PasswordResetTokens } from './modules/identity/application/usecases/password-reset-tokens.js';
import { RequestPasswordReset } from './modules/identity/application/usecases/request-password-reset.js';
import { UpdateProfile } from './modules/identity/application/usecases/update-profile.js';
import type { UserRepository } from './modules/identity/application/usecases/user-repository.js';
import { DrizzleUserRepository } from './modules/identity/infra/db/drizzle-user-repository.js';
import { BcryptPasswordHasher } from './modules/identity/infra/drivers/auth/bcrypt-password-hasher.js';
import { CryptoPasswordResetTokens } from './modules/identity/infra/drivers/auth/crypto-password-reset-tokens.js';
import { SystemClock } from './modules/identity/infra/drivers/clock/system-clock.js';
import { ConsolePasswordResetMailer } from './modules/identity/infra/drivers/email/console-password-reset-mailer.js';
import { ResendPasswordResetMailer } from './modules/identity/infra/drivers/email/resend-password-reset-mailer.js';
import { UnavailablePasswordResetMailer } from './modules/identity/infra/drivers/email/unavailable-password-reset-mailer.js';
import { FixedWindowRateLimiter } from './modules/identity/infra/drivers/rate-limit/fixed-window-rate-limiter.js';
import { GetServiceDependencies } from './modules/tracing/application/usecases/get-service-dependencies.js';
import { ListSpanLogs } from './modules/tracing/application/usecases/list-span-logs.js';
import type { ServiceCalls } from './modules/tracing/application/usecases/service-calls.js';
import type { SpanLogs } from './modules/tracing/application/usecases/span-logs.js';
import { ClickHouseTracingTelemetry } from './modules/tracing/infra/db/clickhouse-tracing-telemetry.js';
import { DraftLogAlert } from './modules/logs/application/usecases/draft-log-alert.js';
import { GetLogHistogram } from './modules/logs/application/usecases/get-log-histogram.js';
import { IngestLogs } from './modules/logs/application/usecases/ingest-logs.js';
import { ListFieldValues } from './modules/logs/application/usecases/list-field-values.js';
import { ListLogFields } from './modules/logs/application/usecases/list-log-fields.js';
import { AddLogDropRule, ListLogDropRules, RemoveLogDropRule } from './modules/logs/application/usecases/log-drop-rules.js';
import type { LogDropRuleRepository } from './modules/logs/application/usecases/log-drop-rule-repository.js';
import type { LogSearch } from './modules/logs/application/usecases/log-search.js';
import type { LogStore } from './modules/logs/application/usecases/log-store.js';
import { SearchLogs } from './modules/logs/application/usecases/search-logs.js';
import { DrizzleLogDropRuleRepository } from './modules/logs/infra/db/drizzle-log-drop-rule-repository.js';
import { ClickHouseLogSearch } from './modules/logs/infra/db/clickhouse-log-search.js';
import { ClickHouseLogStore } from './modules/logs/infra/db/clickhouse-log-store.js';
import { ApplyDataRetention } from './modules/identity/application/usecases/apply-data-retention.js';
import type { ExpiredTelemetry } from './modules/identity/application/usecases/expired-telemetry.js';
import { ClickHouseExpiredTelemetry } from './modules/identity/infra/db/clickhouse-expired-telemetry.js';
import type { AnyRouter } from '@trpc/server';
import { AuthenticateMcpRequest } from './modules/mcp/application/usecases/authenticate-mcp-request.js';
import { ApproveAuthorization, DenyAuthorization, ReviewAuthorizationRequest } from './modules/mcp/application/usecases/authorize-mcp-client.js';
import { ExchangeAuthorizationCode, RefreshMcpTokens } from './modules/mcp/application/usecases/issue-mcp-tokens.js';
import { ListMcpConnections, RevokeMcpConnection } from './modules/mcp/application/usecases/manage-mcp-connections.js';
import { RegisterOAuthClient } from './modules/mcp/application/usecases/register-oauth-client.js';
import {
  DrizzleAuthorizationCodeRepository,
  DrizzleMcpConnectionRepository,
  DrizzleOAuthClientRepository,
} from './modules/mcp/infra/db/drizzle-mcp-repositories.js';
import { CryptoTokenSecrets } from './modules/mcp/infra/drivers/crypto/crypto-token-secrets.js';
import { OPERATION_DESCRIPTIONS } from './modules/mcp/infra/drivers/mcp/operation-descriptions.js';
import { PlatformOperations } from './modules/mcp/infra/drivers/mcp/platform-operations.js';
import type { contextFor } from './modules/identity/infra/drivers/trpc/create-context.js';

/** Password reset requests one client address may make in a window. */
const PASSWORD_RESET_REQUESTS_PER_ADDRESS = 10;
const PASSWORD_RESET_REQUEST_WINDOW_SECONDS = 15 * 60;

/** The composition root: the only place that picks the implementation of each port. */
export interface Adapters {
  users: UserRepository;
  passwordHasher: PasswordHasher;
  passwordResetTokens: PasswordResetTokens;
  passwordResetMailer: PasswordResetMailer;
  clock: Clock;
  errorGroups: ErrorGroupRepository;
  errorOccurrences: ErrorOccurrences;
  errorFingerprints: ErrorFingerprints;
  organizationMembers: OrganizationMembers;
  ids: IdGenerator;
  alerts: AlertRepository;
  alertQueries: AlertQueryRunner;
  notificationChannels: NotificationChannels;
  alertNotifier: AlertNotifier;
  dashboards: DashboardRepository;
  widgetTelemetry: WidgetTelemetry;
  serviceCalls: ServiceCalls;
  spanLogs: SpanLogs;
  logSearch: LogSearch;
  logDropRules: LogDropRuleRepository;
  logStore: LogStore;
  expiredTelemetry: ExpiredTelemetry;
}

const reportPasswordResetEmailNotSent = (reason: string) => console.error(`Password reset email not sent: ${reason}`);

function passwordResetMailer(env: Env): PasswordResetMailer {
  if (env.appUrl && env.resend) {
    return new ResendPasswordResetMailer(
      new Resend(env.resend.apiKey).emails,
      env.resend.fromEmail,
      env.appUrl,
      reportPasswordResetEmailNotSent,
    );
  }
  // The link is a credential: it may show up in a development log, never in a production one.
  if (env.appUrl && !env.production) {
    return new ConsolePasswordResetMailer(env.appUrl, (line) => console.log(line));
  }
  return new UnavailablePasswordResetMailer(reportPasswordResetEmailNotSent);
}

export function createAdapters(database: Database, telemetry: TelemetryDatabase, env: Env): Adapters {
  const channels = new DrizzleNotificationChannels(database);
  return {
    users: new DrizzleUserRepository(database),
    passwordHasher: new BcryptPasswordHasher(),
    passwordResetTokens: new CryptoPasswordResetTokens(),
    passwordResetMailer: passwordResetMailer(env),
    clock: new SystemClock(),
    errorGroups: new DrizzleErrorGroupRepository(database),
    errorOccurrences: new ClickHouseErrorOccurrences(telemetry),
    errorFingerprints: new Sha256ErrorFingerprints(),
    organizationMembers: new DrizzleOrganizationMembers(database),
    ids: { next: () => randomUUID() },
    alerts: new DrizzleAlertRepository(database),
    alertQueries: new ClickHouseAlertQueryRunner(telemetry),
    dashboards: new DrizzleDashboardRepository(database),
    widgetTelemetry: new ClickHouseWidgetTelemetry(telemetry, database),
    notificationChannels: channels,
    alertNotifier: new ChannelAlertNotifier(
      (projectId, ids) => channels.enabledChannels(projectId, ids),
      sendNotification,
      (failure) => console.error(`[Alerts] ${failure}`),
    ),
    serviceCalls: new ClickHouseTracingTelemetry(telemetry),
    spanLogs: new ClickHouseTracingTelemetry(telemetry),
    logSearch: new ClickHouseLogSearch(telemetry),
    logDropRules: new DrizzleLogDropRuleRepository(database),
    logStore: new ClickHouseLogStore(telemetry),
    expiredTelemetry: new ClickHouseExpiredTelemetry(telemetry, database),
  };
}

export function createContainer(adapters: Adapters) {
  return {
    requestPasswordReset: new RequestPasswordReset(
      adapters.users,
      adapters.passwordResetTokens,
      adapters.passwordResetMailer,
      adapters.clock,
      (failure) => console.error('Password reset not started:', failure),
    ),
    completePasswordReset: new CompletePasswordReset(
      adapters.users,
      adapters.passwordResetTokens,
      adapters.passwordHasher,
      adapters.clock,
    ),
    updateProfile: new UpdateProfile(adapters.users, adapters.passwordHasher, adapters.clock),
    changePassword: new ChangePassword(adapters.users, adapters.passwordHasher, adapters.clock),
    passwordResetRequestLimiter: new FixedWindowRateLimiter(
      PASSWORD_RESET_REQUESTS_PER_ADDRESS,
      PASSWORD_RESET_REQUEST_WINDOW_SECONDS,
      adapters.clock,
    ),
    syncErrorGroups: new SyncErrorGroups(adapters.errorGroups, adapters.errorOccurrences, adapters.errorFingerprints, adapters.ids),
    listErrorGroups: new ListErrorGroups(adapters.errorGroups, adapters.errorOccurrences, adapters.errorFingerprints, adapters.clock),
    getErrorsOverview: new GetErrorsOverview(adapters.errorGroups, adapters.errorOccurrences, adapters.organizationMembers, adapters.clock),
    changeErrorGroupsStatus: new ChangeErrorGroupsStatus(adapters.errorGroups),
    assignErrorGroups: new AssignErrorGroups(adapters.errorGroups, adapters.organizationMembers),
    mergeErrorGroups: new MergeErrorGroups(adapters.errorGroups),
    getAlert: new GetAlert(adapters.alerts),
    checkAlert: new CheckAlert(adapters.alertQueries, adapters.clock),
    saveAlert: new SaveAlert(adapters.alerts, adapters.notificationChannels, adapters.ids, adapters.clock),
    runAlertChecks: new RunAlertChecks(adapters.alerts, adapters.alertQueries, adapters.alertNotifier, adapters.clock, (failure, alertId) =>
      console.error(`[Alerts] Alert ${alertId} not checked:`, failure),
    ),
    manageDashboards: new ManageDashboards(adapters.dashboards, adapters.ids, adapters.clock),
    editWidgets: new EditWidgets(adapters.dashboards, adapters.ids, adapters.clock),
    readWidgetData: new ReadWidgetData(adapters.dashboards, adapters.widgetTelemetry, new AlertQuerySeries(adapters.alertQueries), adapters.clock),
    getServiceDependencies: new GetServiceDependencies(adapters.serviceCalls),
    listSpanLogs: new ListSpanLogs(adapters.spanLogs),
    searchLogs: new SearchLogs(adapters.logSearch, adapters.clock),
    getLogHistogram: new GetLogHistogram(adapters.logSearch, adapters.clock),
    listFieldValues: new ListFieldValues(adapters.logSearch, adapters.clock),
    listLogFields: new ListLogFields(adapters.logSearch, adapters.clock),
    listLogDropRules: new ListLogDropRules(adapters.logDropRules),
    addLogDropRule: new AddLogDropRule(adapters.logDropRules, adapters.ids, adapters.clock),
    removeLogDropRule: new RemoveLogDropRule(adapters.logDropRules),
    draftLogAlert: new DraftLogAlert(),
    ingestLogs: new IngestLogs(adapters.logDropRules, adapters.logStore),
    applyDataRetention: new ApplyDataRetention(adapters.expiredTelemetry, adapters.clock),
  };
}

export type Container = ReturnType<typeof createContainer>;

/**
 * The support center (end users, browser sessions, deployments, uptime, status pages, runbooks, help desk and
 * the assistant): its own adapters, picked from the support center environment.
 */
/** `appUrl` makes the links back to Tracklime in what the help desk receives. */
export function createSupportCenter(
  database: Database,
  telemetry: TelemetryDatabase,
  env: SupportCenterEnv & { appUrl?: string | null },
  clock: SupportClock = new SystemSupportClock(),
) {
  const supportTelemetry = new ClickHouseSupportTelemetry(telemetry);
  const storage: FileStorage = env.storage ? new S3FileStorage(env.storage) : new UnavailableFileStorage();
  const sourceMaps = new DrizzleSourceMapRepository(database);
  const recordingChunks = new DrizzleRecordingChunkRepository(database);
  const uptimeMonitors = new DrizzleUptimeMonitorRepository(database);
  const uptimeChecks = new DrizzleUptimeCheckLog(database);
  const listUptimeMonitors = new ListUptimeMonitors(uptimeMonitors, uptimeChecks, clock);
  const notificationChannels = new DrizzleNotificationChannels(database);
  const statusPages = new DrizzleStatusPageRepository(database);
  const statusIncidents = new DrizzleStatusIncidentRepository(database);
  const runbooks = new DrizzleRunbookRepository(database);
  const runbookErrorGroups = new DrizzleRunbookErrorGroups(database);
  const ids = new RandomIdGenerator();
  const getTimeline = new GetTimeline(supportTelemetry, clock);
  const getErrorGroupBrief = new GetErrorGroupBrief(new ClickHouseErrorGroupBriefs(telemetry, database));
  const runbooksForErrorGroup = new RunbooksForErrorGroup(runbooks, runbookErrorGroups);
  const helpdeskIntegrations = new DrizzleHelpdeskIntegrationRepository(database);
  const helpdeskTickets = new DrizzleHelpdeskTicketRepository(database);
  const helpdeskErrorGroups = new SupportHelpdeskErrorGroups(getErrorGroupBrief);
  const languageModel = env.languageModel ? new AzureLanguageModel(env.languageModel) : new UnavailableLanguageModel();
  const assistantSources = new ModuleAssistantSources(getErrorGroupBrief, runbooksForErrorGroup, getTimeline);
  const deployments = new DrizzleDeploymentRepository(database);
  return {
    apiKeyCredentials: new DrizzleApiKeyCredentials(database),
    getTimeline,
    getErrorGroupBrief,
    listEndUsers: new ListEndUsers(supportTelemetry, clock),
    searchEverything: new SearchEverything(new ClickHouseSearchIndex(telemetry, database, () => clock.now())),
    reportDeployment: new ReportDeployment(deployments, ids, clock),
    detectDeployments: new DetectDeployments(deployments, ids),
    listDeployments: new ListDeployments(deployments, new ClickHouseDeploymentTelemetry(telemetry, database)),
    uploadSourceMap: new UploadSourceMap(sourceMaps, storage, ids, clock),
    listSourceMaps: new ListSourceMaps(sourceMaps),
    symbolicateStack: new SymbolicateStack(sourceMaps, storage, new SourceMapJsReader()),
    storeRecordingChunk: new StoreRecordingChunk(recordingChunks, storage, ids, clock),
    getSessionRecording: new GetSessionRecording(recordingChunks, storage),
    saveUptimeMonitor: new SaveUptimeMonitor(uptimeMonitors, ids, clock),
    deleteUptimeMonitor: new DeleteUptimeMonitor(uptimeMonitors),
    listUptimeMonitors,
    listUptimeChecks: new ListUptimeChecks(uptimeMonitors, uptimeChecks),
    runDueUptimeChecks: new RunDueUptimeChecks(
      uptimeMonitors,
      uptimeChecks,
      new FetchHttpProbe(),
      new ChannelUptimeNotifier(
        (projectId, channelIds) => notificationChannels.enabledChannels(projectId, channelIds),
        sendNotification,
        (failure) => console.error(failure),
      ),
      ids,
      clock,
    ),
    getStatusPage: new GetStatusPage(statusPages),
    saveStatusPage: new SaveStatusPage(statusPages, ids, clock),
    listStatusIncidents: new ListStatusIncidents(statusIncidents, clock),
    openStatusIncident: new OpenStatusIncident(statusIncidents, ids, clock),
    postStatusIncidentUpdate: new PostStatusIncidentUpdate(statusIncidents, ids, clock),
    getPublicStatus: new GetPublicStatus(statusPages, statusIncidents, new UptimeStatusComponents(listUptimeMonitors), clock),
    saveRunbook: new SaveRunbook(runbooks, ids, clock),
    deleteRunbook: new DeleteRunbook(runbooks),
    listRunbooks: new ListRunbooks(runbooks),
    runbooksForErrorGroup,
    pinRunbook: new PinRunbook(runbooks, runbookErrorGroups),
    getHelpdeskIntegration: new GetHelpdeskIntegration(helpdeskIntegrations),
    saveHelpdeskIntegration: new SaveHelpdeskIntegration(helpdeskIntegrations, new RandomSigningSecrets(), clock),
    listHelpdeskTickets: new ListHelpdeskTickets(helpdeskTickets),
    linkHelpdeskTicket: new LinkHelpdeskTicket(helpdeskTickets, helpdeskErrorGroups, ids, clock),
    sendErrorGroupToHelpdesk: new SendErrorGroupToHelpdesk(
      helpdeskIntegrations,
      helpdeskTickets,
      helpdeskErrorGroups,
      new SignedHelpdeskWebhook(),
      ids,
      clock,
      env.appUrl ?? null,
    ),
    getAssistantStatus: new GetAssistantStatus(languageModel),
    explainErrorGroup: new ExplainErrorGroup(assistantSources, languageModel),
    summarizeTimeline: new SummarizeTimeline(assistantSources, languageModel),
    askProjectAssistant: new AskProjectAssistant(languageModel, clock),
  };
}

export type SupportCenter = ReturnType<typeof createSupportCenter>;

/**
 * MCP access: the OAuth server that lets a user connect an assistant, and the platform operations the assistant
 * then runs as that user.
 */
export function createMcpAccess(database: Database, clock: SupportClock = new SystemSupportClock()) {
  const clients = new DrizzleOAuthClientRepository(database);
  const codes = new DrizzleAuthorizationCodeRepository(database);
  const connections = new DrizzleMcpConnectionRepository(database);
  const secrets = new CryptoTokenSecrets();
  const ids = new RandomIdGenerator();
  const users = new DrizzleUserRepository(database);
  return {
    registerOAuthClient: new RegisterOAuthClient(clients, secrets, ids, clock),
    reviewAuthorizationRequest: new ReviewAuthorizationRequest(clients),
    approveAuthorization: new ApproveAuthorization(clients, codes, secrets, clock),
    denyAuthorization: new DenyAuthorization(clients),
    exchangeAuthorizationCode: new ExchangeAuthorizationCode(clients, codes, connections, secrets, ids, clock),
    refreshMcpTokens: new RefreshMcpTokens(clients, connections, secrets, clock),
    authenticateMcpRequest: new AuthenticateMcpRequest(connections, secrets, clock),
    listMcpConnections: new ListMcpConnections(connections),
    revokeMcpConnection: new RevokeMcpConnection(connections),
    /** The procedures of the app router as MCP tools, each run as the user of the connection, in the context the web app builds. */
    platformOperations: (appRouter: AnyRouter, contextOf: typeof contextFor) =>
      new PlatformOperations(appRouter, OPERATION_DESCRIPTIONS, async ({ req, res, userId, projectId }) =>
        contextOf({ req, res, user: (await users.findById(userId)) ?? undefined, projectId }),
      ),
  };
}

export type McpAccess = ReturnType<typeof createMcpAccess>;
