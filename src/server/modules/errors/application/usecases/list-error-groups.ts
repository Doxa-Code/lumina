import { ERROR_GROUP_PAGE_SIZE, ERROR_HISTOGRAM_HOURS, type ListErrorGroupsInput } from '../../../../../shared/error-groups.js';
import { type Either, right } from '../../../../../shared/either.js';
import { hourlyHistogram } from '../../domain/error-histogram.js';
import type { ErrorGroupPage } from '../dto/error-groups-dto.js';
import type { Clock } from './clock.js';
import type { ErrorFingerprints } from './error-fingerprints.js';
import type { ErrorGroupRepository } from './error-group-repository.js';
import { errorGroupViewOf } from './error-group-view.js';
import type { ErrorOccurrences } from './error-occurrences.js';

const HOUR_MS = 3_600_000;

/** One page of the error groups of a project, each with its occurrences per hour in the last 24 hours. */
export class ListErrorGroups {
  constructor(
    private readonly groups: ErrorGroupRepository,
    private readonly occurrences: ErrorOccurrences,
    private readonly fingerprints: ErrorFingerprints,
    private readonly clock: Clock,
  ) {}

  async execute(projectId: string, input: ListErrorGroupsInput): Promise<Either<never, ErrorGroupPage>> {
    const { groups, total } = await this.groups.list(projectId, {
      status: input.status,
      service: input.service,
      search: input.search,
      sort: input.sort,
      offset: (input.page - 1) * ERROR_GROUP_PAGE_SIZE,
      limit: ERROR_GROUP_PAGE_SIZE,
    });

    const now = this.clock.now();
    const recent = groups.length === 0 ? [] : await this.occurrences.of(projectId, new Date(now.getTime() - ERROR_HISTOGRAM_HOURS * HOUR_MS));
    const timesOf = new Map<string, Date[]>();
    for (const occurrence of recent) {
      const fingerprint = this.fingerprints.of(occurrence);
      const times = timesOf.get(fingerprint) ?? [];
      times.push(occurrence.occurredAt);
      timesOf.set(fingerprint, times);
    }

    return right({
      items: groups.map((group) =>
        errorGroupViewOf(group, hourlyHistogram(group.fingerprints.flatMap((fingerprint) => timesOf.get(fingerprint) ?? []), now, ERROR_HISTOGRAM_HOURS)),
      ),
      total,
      page: input.page,
      pageCount: Math.max(1, Math.ceil(total / ERROR_GROUP_PAGE_SIZE)),
    });
  }
}
