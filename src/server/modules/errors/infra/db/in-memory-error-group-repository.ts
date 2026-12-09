import { ERROR_GROUP_STATUSES, type ErrorGroupStatus } from '../../../../../shared/error-groups.js';
import type { ErrorGroupCriteria, ErrorGroupRepository } from '../../application/usecases/error-group-repository.js';
import { ErrorGroup, type ErrorGroupProps } from '../../domain/error-group.js';

const propsOf = (group: ErrorGroup): ErrorGroupProps => ({
  id: group.id,
  projectId: group.projectId,
  fingerprint: group.fingerprint,
  mergedFingerprints: [...group.mergedFingerprints],
  title: group.title,
  type: group.type,
  firstSeenAt: group.firstSeenAt,
  lastSeenAt: group.lastSeenAt,
  eventCount: group.eventCount,
  status: group.status,
  assigneeId: group.assigneeId,
  services: [...group.services],
});

const ORDER: Record<ErrorGroupCriteria['sort'], (a: ErrorGroupProps, b: ErrorGroupProps) => number> = {
  'last-seen': (a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime(),
  'first-seen': (a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime(),
  events: (a, b) => b.eventCount - a.eventCount,
};

/** Keeps error groups in memory, for tests. Stores copies, so a group changes only when it is saved. */
export class InMemoryErrorGroupRepository implements ErrorGroupRepository {
  private readonly rows = new Map<string, ErrorGroupProps>();

  async allOf(projectId: string) {
    return this.of(projectId).map((row) => ErrorGroup.reconstitute(row));
  }

  async findByIds(projectId: string, ids: readonly string[]) {
    return this.of(projectId)
      .filter((row) => ids.includes(row.id))
      .map((row) => ErrorGroup.reconstitute(row));
  }

  async list(projectId: string, criteria: ErrorGroupCriteria) {
    const search = criteria.search.toLowerCase();
    const matching = this.of(projectId)
      .filter((row) => row.status === criteria.status)
      .filter((row) => criteria.service === null || row.services.includes(criteria.service))
      .filter((row) => row.title.toLowerCase().includes(search))
      .sort(ORDER[criteria.sort]);
    return {
      groups: matching.slice(criteria.offset, criteria.offset + criteria.limit).map((row) => ErrorGroup.reconstitute(row)),
      total: matching.length,
    };
  }

  async countByStatus(projectId: string) {
    const counts = Object.fromEntries(ERROR_GROUP_STATUSES.map((status) => [status, 0])) as Record<ErrorGroupStatus, number>;
    for (const row of this.of(projectId)) counts[row.status] += 1;
    return counts;
  }

  async servicesOf(projectId: string) {
    return [...new Set(this.of(projectId).flatMap((row) => row.services))].sort();
  }

  async add(groups: readonly ErrorGroup[]) {
    for (const group of groups) this.rows.set(group.id, propsOf(group));
  }

  async recordEvents(groups: readonly ErrorGroup[]) {
    for (const group of groups) {
      const row = this.rows.get(group.id);
      if (!row) continue;
      const { eventCount, firstSeenAt, lastSeenAt, services } = propsOf(group);
      this.rows.set(group.id, { ...row, eventCount, firstSeenAt, lastSeenAt, services });
    }
  }

  async save(groups: readonly ErrorGroup[]) {
    for (const group of groups) {
      if (this.rows.has(group.id)) this.rows.set(group.id, propsOf(group));
    }
  }

  async remove(projectId: string, ids: readonly string[]) {
    for (const id of ids) {
      if (this.rows.get(id)?.projectId === projectId) this.rows.delete(id);
    }
  }

  private of(projectId: string) {
    return [...this.rows.values()].filter((row) => row.projectId === projectId);
  }
}
