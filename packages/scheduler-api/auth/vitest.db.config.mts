import { defineConfig } from 'vite';

import { getViteBaseConfig } from '../../../tools/vite.config.base';

const base = getViteBaseConfig({
  dirName: import.meta.dirname,
  nameSuffix: '-db',
});

// Named `vitest.db.config` so the Nx vitest plugin and the root `projects` glob
// do not pick it up as a unit-test project: these specs need a running Postgres
// (`docker compose up -d --wait postgres`) and run with `nx test-db scheduler-api-auth`.
export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ['src/**/*.db.spec.ts'],
    globalSetup: ['src/test-utils/db-global-setup.ts'],
    // The specs share one database and empty its tables between cases
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
