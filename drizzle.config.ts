import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set. Add it to .env (see .env.example).');
}

export default defineConfig({
  schema: [
    './src/server/modules/*/infra/db/schema.ts',
    './src/infrastructure/database/schema/telemetry.ts',
    './src/infrastructure/database/schema/query.ts',
  ],
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl,
  },
  verbose: true,
  strict: true,
});
