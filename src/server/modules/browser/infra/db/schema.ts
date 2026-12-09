import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { projects } from '../../../../../infrastructure/database/schema/index';

/** A source map uploaded for one minified file of one release; the map itself is in the object storage. */
export const sourceMaps = pgTable(
  'source_maps',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    release: varchar('release', { length: 100 }).notNull(),
    fileUrl: text('file_url').notNull(),
    objectKey: text('object_key').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    fileIdx: uniqueIndex('source_maps_project_release_file_idx').on(table.projectId, table.release, table.fileUrl),
  }),
);

/** One piece of the recording of a browser session; the events are in the object storage. */
export const sessionRecordingChunks = pgTable(
  'session_recording_chunks',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    sessionId: varchar('session_id', { length: 128 }).notNull(),
    sequence: integer('sequence').notNull(),
    objectKey: text('object_key').notNull(),
    eventCount: integer('event_count').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    chunkIdx: uniqueIndex('session_recording_chunks_session_sequence_idx').on(table.projectId, table.sessionId, table.sequence),
    timeIdx: index('session_recording_chunks_project_time_idx').on(table.projectId, table.startedAt),
  }),
);
