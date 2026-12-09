import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { DEFAULT_TIMELINE_DAYS } from '../../domain/timeline-period.js';
import type { EndUserActivity } from '../dto/timeline-dto.js';
import type { SupportTelemetry } from './support-telemetry.js';

const END_USERS_LIMIT = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The end users seen in the same period a timeline shows by default, the most recently seen first. */
export class ListEndUsers {
  constructor(
    private readonly telemetry: SupportTelemetry,
    private readonly clock: Clock,
  ) {}

  execute(input: { projectId: string }): Promise<EndUserActivity[]> {
    const since = new Date(this.clock.now().getTime() - DEFAULT_TIMELINE_DAYS * DAY_MS);
    return this.telemetry.recentEndUsers(input.projectId, since, END_USERS_LIMIT);
  }
}
