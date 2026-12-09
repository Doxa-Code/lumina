import { ERROR_HISTOGRAM_HOURS } from '../../../../../shared/error-groups.js';
import { type Either, right } from '../../../../../shared/either.js';
import { hourlyHistogram, percentChange } from '../../domain/error-histogram.js';
import type { ErrorsOverview } from '../dto/error-groups-dto.js';
import type { Clock } from './clock.js';
import type { ErrorGroupRepository } from './error-group-repository.js';
import type { ErrorOccurrences } from './error-occurrences.js';
import type { OrganizationMembers } from './organization-members.js';

const HOUR_MS = 3_600_000;

/** What the errors screen shows around the list: groups per status, services, assignees and the last 24 hours. */
export class GetErrorsOverview {
  constructor(
    private readonly groups: ErrorGroupRepository,
    private readonly occurrences: ErrorOccurrences,
    private readonly members: OrganizationMembers,
    private readonly clock: Clock,
  ) {}

  async execute(project: { id: string; organizationId: string }): Promise<Either<never, ErrorsOverview>> {
    const now = this.clock.now();
    const window = ERROR_HISTOGRAM_HOURS * HOUR_MS;
    const dayStart = now.getTime() - window;
    const [countByStatus, services, assignees, recent] = await Promise.all([
      this.groups.countByStatus(project.id),
      this.groups.servicesOf(project.id),
      this.members.of(project.organizationId),
      this.occurrences.of(project.id, new Date(dayStart - window)),
    ]);

    const lastDay = recent.filter((occurrence) => occurrence.occurredAt.getTime() > dayStart).map((occurrence) => occurrence.occurredAt);
    const eventsPrevious24h = recent.length - lastDay.length;
    return right({
      countByStatus,
      services,
      assignees,
      eventsLast24h: lastDay.length,
      eventsPrevious24h,
      change: percentChange(lastDay.length, eventsPrevious24h),
      histogram: hourlyHistogram(lastDay, now, ERROR_HISTOGRAM_HOURS),
    });
  }
}
