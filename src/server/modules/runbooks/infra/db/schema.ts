import { index, pgTable, primaryKey, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { errorGroups, projects } from '../../../../../infrastructure/database/schema/index';

export const runbooks = pgTable(
  'runbooks',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    body: text('body').notNull(),
    errorTextPattern: varchar('error_text_pattern', { length: 200 }),
    serviceName: varchar('service_name', { length: 255 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    projectIdx: index('runbooks_project_idx').on(table.projectId),
  }),
);

/** A runbook pinned to an error group by hand, besides the ones its rules match. */
export const runbookErrorGroups = pgTable(
  'runbook_error_groups',
  {
    runbookId: uuid('runbook_id')
      .notNull()
      .references(() => runbooks.id, { onDelete: 'cascade' }),
    errorGroupId: uuid('error_group_id')
      .notNull()
      .references(() => errorGroups.id, { onDelete: 'cascade' }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.runbookId, table.errorGroupId] }),
  }),
);
