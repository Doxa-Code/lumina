import { index, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import type { LogDropRuleKind } from '../../../../../shared/log-drop-rules';
import { projects } from '../../../../../infrastructure/database/schema/index';

/** The log drop rules of each project, applied by the ingestion before a log is stored. */
export const logDropRules = pgTable(
  'log_drop_rules',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 20 }).$type<LogDropRuleKind>().notNull(),
    value: varchar('value', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    projectIdx: index('log_drop_rules_project_idx').on(table.projectId),
    kindValueUnique: uniqueIndex('log_drop_rules_project_kind_value_unique').on(table.projectId, table.kind, table.value),
  }),
);
