import { and, count, desc, eq, ilike, inArray, sql, type SQL } from 'drizzle-orm';
import { ERROR_GROUP_STATUSES, type ErrorGroupStatus } from '../../../../../shared/error-groups.js';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { ErrorGroupCriteria, ErrorGroupRepository } from '../../application/usecases/error-group-repository.js';
import { ErrorGroup } from '../../domain/error-group.js';

type ErrorGroupRow = typeof errorGroups.$inferSelect;

const statusOf = (value: string): ErrorGroupStatus =>
  (ERROR_GROUP_STATUSES as readonly string[]).includes(value) ? (value as ErrorGroupStatus) : 'active';
const textsOf = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

const groupOf = (row: ErrorGroupRow): ErrorGroup =>
  ErrorGroup.reconstitute({
    id: row.id,
    projectId: row.projectId,
    fingerprint: row.fingerprint,
    mergedFingerprints: textsOf(row.mergedFingerprints),
    title: row.title,
    type: row.type,
    firstSeenAt: row.firstSeenAt,
    lastSeenAt: row.lastSeenAt,
    eventCount: Number.parseInt(row.eventCount, 10) || 0,
    status: statusOf(row.status),
    assigneeId: row.assignedTo,
    services: textsOf(row.services),
  });

const eventColumnsOf = (group: ErrorGroup) => ({
  eventCount: String(group.eventCount),
  firstSeenAt: group.firstSeenAt,
  lastSeenAt: group.lastSeenAt,
  services: [...group.services],
});

const columnsOf = (group: ErrorGroup) => ({
  ...eventColumnsOf(group),
  mergedFingerprints: [...group.mergedFingerprints],
  title: group.title.slice(0, 500),
  type: group.type,
  status: group.status,
  assignedTo: group.assigneeId,
});

/** A LIKE pattern that matches the text literally anywhere. */
const containing = (text: string) => `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;

const ORDER_BY: Record<ErrorGroupCriteria['sort'], SQL> = {
  'last-seen': desc(errorGroups.lastSeenAt),
  'first-seen': desc(errorGroups.firstSeenAt),
  events: sql`CAST(${errorGroups.eventCount} AS INTEGER) DESC`,
};

export class DrizzleErrorGroupRepository implements ErrorGroupRepository {
  constructor(private readonly db: Database) {}

  async allOf(projectId: string) {
    const rows = await this.db.select().from(errorGroups).where(eq(errorGroups.projectId, projectId));
    return rows.map(groupOf);
  }

  async findByIds(projectId: string, ids: readonly string[]) {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(errorGroups)
      .where(and(eq(errorGroups.projectId, projectId), inArray(errorGroups.id, [...ids])));
    return rows.map(groupOf);
  }

  async list(projectId: string, criteria: ErrorGroupCriteria) {
    const where = and(
      eq(errorGroups.projectId, projectId),
      eq(errorGroups.status, criteria.status),
      criteria.service === null ? undefined : sql`${errorGroups.services} @> ${JSON.stringify([criteria.service])}::jsonb`,
      criteria.search === '' ? undefined : ilike(errorGroups.title, containing(criteria.search)),
    );
    const [rows, [counted]] = await Promise.all([
      this.db
        .select()
        .from(errorGroups)
        .where(where)
        .orderBy(ORDER_BY[criteria.sort], desc(errorGroups.id))
        .limit(criteria.limit)
        .offset(criteria.offset),
      this.db.select({ total: count() }).from(errorGroups).where(where),
    ]);
    return { groups: rows.map(groupOf), total: counted?.total ?? 0 };
  }

  async countByStatus(projectId: string) {
    const rows = await this.db
      .select({ status: errorGroups.status, total: count() })
      .from(errorGroups)
      .where(eq(errorGroups.projectId, projectId))
      .groupBy(errorGroups.status);
    const counts = Object.fromEntries(ERROR_GROUP_STATUSES.map((status) => [status, 0])) as Record<ErrorGroupStatus, number>;
    for (const row of rows) counts[statusOf(row.status)] += row.total;
    return counts;
  }

  async servicesOf(projectId: string) {
    const rows = await this.db
      .select({ service: sql<string>`jsonb_array_elements_text(${errorGroups.services})` })
      .from(errorGroups)
      .where(eq(errorGroups.projectId, projectId));
    return [...new Set(rows.map((row) => row.service))].sort();
  }

  async add(groups: readonly ErrorGroup[]) {
    if (groups.length === 0) return;
    await this.db.insert(errorGroups).values(
      groups.map((group) => ({ id: group.id, projectId: group.projectId, fingerprint: group.fingerprint, ...columnsOf(group) })),
    );
  }

  async recordEvents(groups: readonly ErrorGroup[]) {
    for (const group of groups) {
      await this.db
        .update(errorGroups)
        .set({ ...eventColumnsOf(group), updatedAt: new Date() })
        .where(and(eq(errorGroups.id, group.id), eq(errorGroups.projectId, group.projectId)));
    }
  }

  async save(groups: readonly ErrorGroup[]) {
    for (const group of groups) {
      await this.db
        .update(errorGroups)
        .set({ ...columnsOf(group), updatedAt: new Date() })
        .where(and(eq(errorGroups.id, group.id), eq(errorGroups.projectId, group.projectId)));
    }
  }

  async remove(projectId: string, ids: readonly string[]) {
    if (ids.length === 0) return;
    await this.db.delete(errorGroups).where(and(eq(errorGroups.projectId, projectId), inArray(errorGroups.id, [...ids])));
  }
}
