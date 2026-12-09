import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { projects } from '../../../../../infrastructure/database/schema/index';

export const statusPages = pgTable(
  'status_pages',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    slug: varchar('slug', { length: 60 }).notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description'),
    published: boolean('published').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    projectIdx: uniqueIndex('status_pages_project_idx').on(table.projectId),
    slugIdx: uniqueIndex('status_pages_slug_idx').on(table.slug),
  }),
);

export const statusIncidents = pgTable(
  'status_incidents',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    impact: varchar('impact', { length: 20, enum: ['degraded', 'outage'] }).notNull(),
    status: varchar('status', { length: 20, enum: ['investigating', 'identified', 'monitoring', 'resolved'] }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => ({
    projectTimeIdx: index('status_incidents_project_time_idx').on(table.projectId, table.startedAt),
  }),
);

export const statusIncidentUpdates = pgTable(
  'status_incident_updates',
  {
    id: uuid('id').primaryKey(),
    incidentId: uuid('incident_id')
      .notNull()
      .references(() => statusIncidents.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 20, enum: ['investigating', 'identified', 'monitoring', 'resolved'] }).notNull(),
    message: text('message').notNull(),
    postedAt: timestamp('posted_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    incidentIdx: index('status_incident_updates_incident_idx').on(table.incidentId, table.postedAt),
  }),
);
