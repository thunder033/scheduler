import { defineConfig } from 'vitest/config';

// Named `vitest.db.config` so the Nx vitest plugin and the root `projects` glob
// do not pick it up as a unit-test project: these specs need a running Postgres
// (`docker compose up -d --wait postgres`) and run with `nx test-db scheduler-api-auth`.
export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/packages/scheduler-api/auth-db',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'scheduler-api-auth-db',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['src/**/*.db.spec.ts'],
    globalSetup: ['src/test-utils/db-global-setup.ts'],
    // The specs share one database and empty its tables between cases
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    reporters: ['default'],
  },
});
