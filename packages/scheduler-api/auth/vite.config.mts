import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

import { getViteBaseConfig } from '../../../tools/vite.config.base';

const base = getViteBaseConfig({ dirName: import.meta.dirname });

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    // The stores are tested against a real database by `nx test-db scheduler-api-auth`
    exclude: [...configDefaults.exclude, '**/*.db.spec.ts'],
    passWithNoTests: true,
  },
});
