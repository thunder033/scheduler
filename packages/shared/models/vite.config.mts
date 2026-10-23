import { defineConfig } from 'vite';

import { getViteBaseConfig } from '../../../tools/vite.config.base';

export default defineConfig(
  getViteBaseConfig({ dirName: import.meta.dirname }),
);
