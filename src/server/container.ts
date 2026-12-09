import { randomUUID } from 'node:crypto';
import { Resend } from 'resend';
import type { Database } from './kernel/infra/db/client.js';
import type { Env } from './kernel/infra/drivers/env/env.js';
import type { Clock as SupportClock } from './kernel/application/usecases/clock.js';
import { SystemClock as SystemSupportClock } from './kernel/infra/drivers/clock/system-clock.js';
import type { SupportCenterEnv } from './kernel/infra/drivers/env/support-center-env.js';
import { GetTimeline } from './modules/support/application/usecases/get-timeline.js';
import { ListEndUsers } from './modules/support/application/usecases/list-end-users.js';
import { SearchEverything } from './modules/support/application/usecases/search-everything.js';
import { DrizzleSearchIndex } from './modules/support/infra/db/drizzle-search-index.js';
import { DrizzleSupportTelemetry } from './modules/support/infra/db/drizzle-support-telemetry.js';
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
import { DrizzleErrorOccurrences } from './modules/errors/infra/db/drizzle-error-occurrences.js';
import { DrizzleOrganizationMembers } from './modules/errors/infra/db/drizzle-organization-members.js';
import { Sha256ErrorFingerprints } from './modules/errors/infra/drivers/hash/sha256-error-fingerprints.js';
import type { Clock } from './modules/identity/application/usecases/clock.js';
import { CompletePasswordReset } from './modules/identity/application/usecases/complete-password-reset.js';
import type { PasswordHasher } from './modules/identity/application/usecases/password-hasher.js';
import type { PasswordResetMailer } from './modules/identity/application/usecases/password-reset-mailer.js';
import type { PasswordResetTokens } from './modules/identity/application/usecases/password-reset-tokens.js';
import { RequestPasswordReset } from './modules/identity/application/usecases/request-password-reset.js';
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
import { DrizzleTracingTelemetry } from './modules/tracing/infra/db/drizzle-tracing-telemetry.js';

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
  serviceCalls: ServiceCalls;
  spanLogs: SpanLogs;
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

export function createAdapters(database: Database, env: Env): Adapters {
  return {
    users: new DrizzleUserRepository(database),
    passwordHasher: new BcryptPasswordHasher(),
    passwordResetTokens: new CryptoPasswordResetTokens(),
    passwordResetMailer: passwordResetMailer(env),
    clock: new SystemClock(),
    errorGroups: new DrizzleErrorGroupRepository(database),
    errorOccurrences: new DrizzleErrorOccurrences(database),
    errorFingerprints: new Sha256ErrorFingerprints(),
    organizationMembers: new DrizzleOrganizationMembers(database),
    ids: { next: () => randomUUID() },
    serviceCalls: new DrizzleTracingTelemetry(database),
    spanLogs: new DrizzleTracingTelemetry(database),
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
    getServiceDependencies: new GetServiceDependencies(adapters.serviceCalls),
    listSpanLogs: new ListSpanLogs(adapters.spanLogs),
  };
}

export type Container = ReturnType<typeof createContainer>;

/**
 * The support center (end users, browser sessions, deployments, uptime, status pages, runbooks, help desk and
 * the assistant): its own adapters, picked from the support center environment.
 */
export function createSupportCenter(database: Database, _env: SupportCenterEnv, clock: SupportClock = new SystemSupportClock()) {
  const telemetry = new DrizzleSupportTelemetry(database);
  return {
    getTimeline: new GetTimeline(telemetry, clock),
    listEndUsers: new ListEndUsers(telemetry, clock),
    searchEverything: new SearchEverything(new DrizzleSearchIndex(database, () => clock.now())),
  };
}

export type SupportCenter = ReturnType<typeof createSupportCenter>;
