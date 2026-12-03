import { defineConfig } from 'vitest/config';

/** Integration tests: they hit the Postgres of DATABASE_URL, inside an isolated schema, one file at a time. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.int.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    setupFiles: ['dotenv/config'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
