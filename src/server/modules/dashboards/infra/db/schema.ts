import { boolean, integer, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { projects, savedQueries, users } from '../../../../../infrastructure/database/schema/index';
import type { WidgetPosition } from '../../../../../shared/dashboard-definition.js';

/**
 * The tables keep the names and the columns they had before the dashboards module. Some columns are not read
 * anymore (layout, filters, time range, refresh interval, default and template flags): the period comes from the
 * address of the screen and the grid from the position of each widget. They stay so no migration drops data.
 */
export const dashboardsExtended = pgTable('dashboards_extended', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  layout: jsonb('layout').notNull().default([]),
  filters: jsonb('filters').notNull().default({}),
  timeRange: jsonb('time_range').notNull().default({ type: 'relative', value: '24h' }),
  refreshInterval: integer('refresh_interval'),

  /** `private` or `team`; `public` came from before and opens the dashboard to the team as well. */
  visibility: varchar('visibility', { length: 50 }).notNull().default('private'),
  isDefault: boolean('is_default').default(false).notNull(),
  isTemplate: boolean('is_template').default(false).notNull(),
  templateCategory: varchar('template_category', { length: 100 }),

  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const dashboardWidgetsExtended = pgTable('dashboard_widgets_extended', {
  id: uuid('id').primaryKey().defaultRandom(),
  dashboardId: uuid('dashboard_id')
    .notNull()
    .references(() => dashboardsExtended.id, { onDelete: 'cascade' }),
  queryId: uuid('query_id').references(() => savedQueries.id),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  type: varchar('type', { length: 50 }).notNull(),
  config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
  position: jsonb('position').$type<WidgetPosition>().notNull(),

  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
