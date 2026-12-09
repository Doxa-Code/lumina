import { boolean, index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { errorGroups, projects } from '../../../../../infrastructure/database/schema/index';

/** Where the project's help desk receives tickets: a webhook signed with a secret. One per project. */
export const helpdeskIntegrations = pgTable('helpdesk_integrations', {
  projectId: uuid('project_id')
    .primaryKey()
    .references(() => projects.id, { onDelete: 'cascade' }),
  webhookUrl: text('webhook_url').notNull(),
  signingSecret: varchar('signing_secret', { length: 128 }).notNull(),
  enabled: boolean('enabled').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});

/** A help desk ticket about an error group: opened from Tracklime or linked by hand. */
export const helpdeskTickets = pgTable(
  'helpdesk_tickets',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    errorGroupId: uuid('error_group_id')
      .notNull()
      .references(() => errorGroups.id, { onDelete: 'cascade' }),
    ticketUrl: text('ticket_url'),
    origin: varchar('origin', { length: 20, enum: ['opened', 'linked'] }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    errorGroupIdx: index('helpdesk_tickets_error_group_idx').on(table.errorGroupId),
  }),
);
