import nx from '@nx/eslint-plugin';
import baseConfig from '../eslint.config.mjs';

/** Shared ESLint config for Angular projects (the UI app and its libs). */
export default [
  ...nx.configs['flat/angular'],
  ...nx.configs['flat/angular-template'],
  ...baseConfig,
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'sch',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'sch',
          style: 'kebab-case',
        },
      ],
    },
  },
];
