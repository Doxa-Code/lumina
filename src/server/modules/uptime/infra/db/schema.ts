import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { projects } from '../../../../../infrastructure/database/schema/index';

export const uptimeMonitors = pgTable(
  'uptime_monitors',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    url: text('url').notNull(),
    expectedStatusMin: integer('expected_status_min').notNull(),
    expectedStatusMax: integer('expected_status_max').notNull(),
    intervalSeconds: integer('interval_seconds').notNull(),
    timeoutMs: integer('timeout_ms').notNull(),
    shownOnStatusPage: boolean('shown_on_status_page').notNull().default(false),
    notificationChannelIds: jsonb('notification_channel_ids').$type<string[]>().notNull().default([]),
    state: varchar('state', { length: 20, enum: ['pending', 'up', 'down'] }).notNull(),
    consecutiveFailures: integer('consecutive_failures').notNull().default(0),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    nextCheckAt: timestamp('next_check_at', { withTimezone: true }).notNull(),
    stateChangedAt: timestamp('state_changed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    dueIdx: index('uptime_monitors_next_check_idx').on(table.nextCheckAt),
    projectIdx: index('uptime_monitors_project_idx').on(table.projectId),
  }),
);

export const uptimeChecks = pgTable(
  'uptime_checks',
  {
    id: uuid('id').primaryKey(),
    monitorId: uuid('monitor_id')
      .notNull()
      .references(() => uptimeMonitors.id, { onDelete: 'cascade' }),
    checkedAt: timestamp('checked_at', { withTimezone: true }).notNull(),
    outcome: varchar('outcome', { length: 10, enum: ['up', 'down'] }).notNull(),
    statusCode: integer('status_code'),
    responseMs: integer('response_ms'),
    failureReason: text('failure_reason'),
  },
  (table) => ({
    monitorTimeIdx: index('uptime_checks_monitor_time_idx').on(table.monitorId, table.checkedAt),
  }),
);
