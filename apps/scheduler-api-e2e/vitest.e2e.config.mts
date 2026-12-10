import { defineConfig } from 'vite';

import { getViteBaseConfig } from '../../tools/vite.config.base';

const base = getViteBaseConfig({ dirName: import.meta.dirname });

// Named `vitest.e2e.config` so the Nx vitest plugin and the root `projects` glob
// do not pick it up as a unit-test project (these specs need a running server).
export default defineConfig({
  ...base,
  test: {
    ...base.test,
    // The specs share one API and database, and sweep up their `e2e-` users at the end
    fileParallelism: false,
    passWithNoTests: true,
    globalSetup: ['src/support/global-setup.ts'],
    setupFiles: ['src/support/test-setup.ts'],
  },
});
