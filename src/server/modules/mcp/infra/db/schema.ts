import { index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from '../../../../../infrastructure/database/schema/index';

/** Applications that registered themselves (RFC 7591) to connect over MCP. */
export const oauthClients = pgTable('oauth_clients', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  redirectUris: jsonb('redirect_uris').$type<string[]>().notNull(),
  authentication: varchar('authentication', { length: 30 }).notNull(),
  secretHash: varchar('secret_hash', { length: 64 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

/** Codes waiting to be exchanged for tokens; each is deleted when used. */
export const oauthAuthorizationCodes = pgTable('oauth_authorization_codes', {
  codeHash: varchar('code_hash', { length: 64 }).primaryKey(),
  clientId: uuid('client_id')
    .notNull()
    .references(() => oauthClients.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  redirectUri: text('redirect_uri').notNull(),
  codeChallenge: varchar('code_challenge', { length: 128 }).notNull(),
  scopes: jsonb('scopes').$type<string[]>().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/** What each user gave each client: scopes and the hashes of the current tokens. */
export const mcpConnections = pgTable(
  'mcp_connections',
  {
    id: uuid('id').primaryKey(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => oauthClients.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scopes: jsonb('scopes').$type<string[]>().notNull(),
    accessTokenHash: varchar('access_token_hash', { length: 64 }).notNull().unique(),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }).notNull(),
    refreshTokenHash: varchar('refresh_token_hash', { length: 64 }).notNull().unique(),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  },
  (table) => ({
    userIdx: index('mcp_connections_user_idx').on(table.userId),
  }),
);
