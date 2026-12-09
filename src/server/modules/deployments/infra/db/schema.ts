import { index, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { projects } from '../../../../../infrastructure/database/schema/index';

export const deployments = pgTable(
  'deployments',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    serviceName: varchar('service_name', { length: 255 }).notNull(),
    version: varchar('version', { length: 100 }).notNull(),
    commitSha: varchar('commit_sha', { length: 40 }),
    description: text('description'),
    environment: varchar('environment', { length: 50 }),
    source: varchar('source', { length: 20, enum: ['reported', 'detected'] }).notNull(),
    deployedAt: timestamp('deployed_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    versionIdx: uniqueIndex('deployments_project_service_version_idx').on(table.projectId, table.serviceName, table.version),
    timeIdx: index('deployments_project_time_idx').on(table.projectId, table.deployedAt),
  }),
);
