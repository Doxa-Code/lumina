import { defineConfig } from 'vitest/config';

/** Unit tests: no database, no network. Integration tests (*.int.test.ts) run with vitest.int.config.ts. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['src/**/*.int.test.ts', 'node_modules/**', 'dist/**'],
  },
});
