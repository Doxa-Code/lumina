import { eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { apiKeys } from './schema.js';

/** What a request signed with an API key may do, found by the hash of the key. */
export interface ApiKeyCredential {
  id: string;
  projectId: string;
  permissions: string[];
  expiresAt: Date | null;
}

export class DrizzleApiKeyCredentials {
  constructor(private readonly database: Database) {}

  async findByHash(keyHash: string): Promise<ApiKeyCredential | null> {
    const [row] = await this.database.select().from(apiKeys).where(eq(apiKeys.keyHash, keyHash)).limit(1);
    if (!row) return null;
    return { id: row.id, projectId: row.projectId, permissions: row.permissions as string[], expiresAt: row.expiresAt };
  }

  async touch(id: string, at: Date): Promise<void> {
    await this.database.update(apiKeys).set({ lastUsedAt: at }).where(eq(apiKeys.id, id));
  }
}
