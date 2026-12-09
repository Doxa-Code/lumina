import { pgTable, uuid, varchar, timestamp, bigint, index } from 'drizzle-orm/pg-core';
import { projects } from '../../../server/modules/identity/infra/db/schema';

// Spans, logs and metrics live in ClickHouse (see server/kernel/infra/db/telemetry-schema.ts).

// Service dependencies for service map
export const serviceDependencies = pgTable(
  'service_dependencies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),

    sourceService: varchar('source_service', { length: 255 }).notNull(),
    targetService: varchar('target_service', { length: 255 }).notNull(),

    requestCount: bigint('request_count', { mode: 'number' }).notNull().default(0),
    errorCount: bigint('error_count', { mode: 'number' }).notNull().default(0),
    avgLatencyMs: varchar('avg_latency_ms', { length: 50 }),
    p99LatencyMs: varchar('p99_latency_ms', { length: 50 }),

    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    projectServiceIdx: index('service_dependencies_project_service_idx').on(
      table.projectId,
      table.sourceService,
      table.targetService
    ),
  })
);

export type ServiceDependencyInsert = typeof serviceDependencies.$inferInsert;
export type ServiceDependencySelect = typeof serviceDependencies.$inferSelect;
