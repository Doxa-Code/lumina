import { boolean, doublePrecision, index, jsonb, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { alertsExtended } from '../../../../../infrastructure/database/schema/query';
import type { CheckedGroup } from '../../domain/alert-check.js';

/** Every check of every alert: when it ran, whether it triggered and the value of each group. */
export const alertChecks = pgTable(
  'alert_checks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    alertId: uuid('alert_id')
      .notNull()
      .references(() => alertsExtended.id, { onDelete: 'cascade' }),
    checkedAt: timestamp('checked_at', { withTimezone: true }).notNull(),
    triggered: boolean('triggered').notNull(),
    /** The value of the group that breached the threshold the most (or of the first group); null without groups. */
    value: doublePrecision('value'),
    groups: jsonb('groups').$type<CheckedGroup[]>().notNull().default([]),
  },
  (table) => ({
    alertCheckedAtIdx: index('alert_checks_alert_checked_at_idx').on(table.alertId, table.checkedAt),
  }),
);
