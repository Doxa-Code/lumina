import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { notificationChannels } from '../../../../../infrastructure/database/schema/query.js';
import type { NotificationChannels } from '../../application/usecases/notification-channels.js';

/** A channel the alert notifier can send to: its kind and how to reach it. */
export interface DeliverableChannel {
  id: string;
  name: string;
  type: string;
  config: Record<string, unknown>;
}

export class DrizzleNotificationChannels implements NotificationChannels {
  constructor(private readonly db: Database) {}

  async existingIds(projectId: string, ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: notificationChannels.id })
      .from(notificationChannels)
      .where(and(eq(notificationChannels.projectId, projectId), inArray(notificationChannels.id, [...ids])));
    return rows.map((row) => row.id);
  }

  /** The enabled channels among the ids, in the project. */
  async enabledChannels(projectId: string, ids: readonly string[]): Promise<DeliverableChannel[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({ id: notificationChannels.id, name: notificationChannels.name, type: notificationChannels.type, config: notificationChannels.config })
      .from(notificationChannels)
      .where(
        and(
          eq(notificationChannels.projectId, projectId),
          inArray(notificationChannels.id, [...ids]),
          eq(notificationChannels.enabled, true),
        ),
      );
  }
}
